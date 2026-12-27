import { lstatSync, readdirSync, watch } from "node:fs";
import path from "node:path";
import { hasErrorCode } from "../../../adapters/folder-config.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import type { WatchFolder } from "../application/ports.ts";

const settleMilliseconds = 60;

const slowestMeasuredWatchStartMilliseconds = 21;
const recheckMilliseconds = slowestMeasuredWatchStartMilliseconds * 10;

const readFingerprint = (file: string): string | undefined => {
  const status = lstatSync(file, { throwIfNoEntry: false });
  return status && [status.ino, status.size, status.mtimeMs, status.ctimeMs].join(":");
};

const readNamesOrNone = (directory: string): readonly string[] => {
  try {
    return readdirSync(directory);
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return [];
    }
    throw error;
  }
};

const readFingerprints = (directory: string): Map<string, string | undefined> =>
  new Map(
    readNamesOrNone(directory).map((name) => [name, readFingerprint(path.join(directory, name))]),
  );

/**
 * macOS では、どれか1つのフォルダの監視を始めるか止めると、見張っているすべてのフォルダで、
 * その前後の変化が届かないことがある（libuv が全体の監視を作り直すため）。
 */
const rechecks = new Set<() => void>();
const pending: { timer?: NodeJS.Timeout } = {};

const recheckAllLater = () => {
  clearTimeout(pending.timer);
  if (rechecks.size === 0) {
    return;
  }
  pending.timer = setTimeout(() => {
    for (const recheck of rechecks) {
      recheck();
    }
  }, recheckMilliseconds);
};

export const createWatchFolder =
  (directory: string): WatchFolder =>
  (onChange, onError) => {
    const lastSeen = new Map<string, string | undefined>();
    const timers = new Map<string, NodeJS.Timeout>();
    const reportLater = (name: string) => {
      // 書きかけの中身や、消して作り直す保存のしかたを拾わないよう、変化が落ち着いてから読む。
      clearTimeout(timers.get(name));
      timers.set(
        name,
        setTimeout(() => {
          timers.delete(name);
          runInBackground(async () => {
            lastSeen.set(name, readFingerprint(path.join(directory, name)));
            await onChange(name);
          }, onError);
        }, settleMilliseconds),
      );
    };
    const recheck = () => {
      try {
        const current = readFingerprints(directory);
        for (const name of new Set([...lastSeen.keys(), ...current.keys()])) {
          if (lastSeen.get(name) !== current.get(name)) {
            reportLater(name);
          }
        }
      } catch (error) {
        onError(error);
      }
    };
    const recordLastSeenThenWatch = () => {
      for (const [name, fingerprint] of readFingerprints(directory)) {
        lastSeen.set(name, fingerprint);
      }
      return watch(directory, (_event, changedName) => {
        if (changedName !== null) {
          reportLater(path.basename(changedName));
        }
      });
    };
    const watcher = recordLastSeenThenWatch();
    watcher.on("error", onError);
    rechecks.add(recheck);
    recheckAllLater();

    return () => {
      watcher.close();
      rechecks.delete(recheck);
      recheckAllLater();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
    };
  };
