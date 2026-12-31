import { toAnsweredFileName, toCommentedFileName } from "#shared/sync-protocol.ts";
import type { FileSyncServerMessage } from "#shared/sync-protocol.ts";
import type { FileLayout } from "#shared/folders.ts";
import { forEachInOrder } from "#shared/in-order.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import { MillisecondsSchema } from "../../../shared/values.ts";
import type { Files } from "../../files/public.ts";
import type { WatchFolder } from "./ports.ts";
import { readConnections } from "./run-message.ts";
import type { MessageSource } from "./run-message.ts";

const presenceInterval = MillisecondsSchema.parse(1000);

interface WatchOptions {
  readonly clock: Clock;
  readonly onError: (error: unknown) => void;
  readonly source: MessageSource;
  readonly watchAnswers: WatchFolder;
  readonly watchComments: WatchFolder;
  readonly watchFiles: WatchFolder;
}

/** 印が古くなるだけではファイルが変わらないので、決まった間隔で読む。 */
const watchConnections = (
  source: MessageSource,
  clock: Clock,
  broadcast: (message: FileSyncServerMessage) => void,
  onError: (error: unknown) => void,
): (() => void) => {
  let last = "";
  const check = async () => {
    const data = await readConnections(source);
    const next = JSON.stringify(data);
    if (next !== last) {
      broadcast({ data, type: "presence" });
    }
    last = next;
  };
  return clock.repeat(presenceInterval, () => {
    runInBackground(check, onError);
  });
};

/**
 * 変わったファイルを読んで知らせる。
 * フォルダごと動かしたり消したりすると、中のファイルの名前は届かないので、前の置き場所と比べて見つける。
 */
const createFileReporter = (
  files: Files,
  broadcast: (message: FileSyncServerMessage) => void,
): ((changed: unknown) => Promise<void>) => {
  const runInOrder = createRunInOrder();
  let last: FileLayout | undefined;
  const report = async (changed: unknown) => {
    const before = last;
    const layout = await files.readLayout();
    last = layout;
    if (JSON.stringify(before) !== JSON.stringify(layout)) {
      broadcast({ data: layout, type: "layout" });
    }
    const known = new Set(before?.places.map(({ name }) => name));
    const present = new Set(layout.places.map(({ name }) => name));
    const { data: touched } = SyncedFileNameSchema.safeParse(changed);
    const added = before === undefined ? [] : [...present].filter((name) => !known.has(name));
    const names = new Set([
      ...(touched === undefined ? [] : [touched]),
      ...added,
      ...[...known].filter((name) => !present.has(name)),
    ]);
    await forEachInOrder(names, async (name) => {
      // 届く順番が変わらないよう、順に読む。
      const data = await files.read(name);
      broadcast(
        data === undefined ? { data: { name }, type: "removed" } : { data, type: "changed" },
      );
    });
  };
  return async (changed) => {
    await runInOrder(async () => {
      await report(changed);
    });
  };
};

/** ファイル、コメント、AI のつながりが変わったら、つながっているブラウザに知らせる。返した関数で止める。 */
export const watchChanges = (
  { clock, onError, source, watchAnswers, watchComments, watchFiles }: WatchOptions,
  broadcast: (message: FileSyncServerMessage) => void,
): (() => void) => {
  const stops = [
    watchFiles(createFileReporter(source.files, broadcast), onError),
    watchAnswers(async (file) => {
      const name = toAnsweredFileName(file);
      if (name === undefined) {
        return;
      }
      broadcast({ data: await source.answers.read(name), type: "answers" });
    }, onError),
    watchComments(async (file) => {
      const name = toCommentedFileName(file);
      if (name === undefined) {
        return;
      }
      broadcast({ data: await source.comments.read(name), type: "comments" });
    }, onError),
    watchConnections(source, clock, broadcast, onError),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
  };
};
