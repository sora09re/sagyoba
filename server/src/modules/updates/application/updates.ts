import { UpdateCheckCountSchema } from "#shared/app-update.ts";
import type { AppUpdate, AppUpdateCheck } from "#shared/app-update.ts";
import type { AppVersion } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import { MillisecondsSchema } from "../../../shared/values.ts";
import type { FilePath } from "../../../shared/values.ts";
import { isNewer } from "../domain/newer-version.ts";
import type { Releases } from "./ports.ts";

const checkInterval = MillisecondsSchema.parse(24 * 60 * 60_000);

/** AI の返事が終わったかを確かめる間隔。 */
const busyInterval = MillisecondsSchema.parse(1000);

export interface UpdatesOptions {
  readonly clock: Clock;
  readonly current: AppVersion;
  /** 前に更新しようとして、起動できなかった版。 */
  readonly failed: AppVersion | undefined;
  /** 起動し直すと途中で止まる AI がいるか。 */
  readonly isBusy: () => Promise<boolean>;
  readonly onError: (error: unknown) => void;
  readonly releases: Releases;
  /** 入れた版で起動し直す。 */
  readonly restart: (version: AppVersion, cliPath: FilePath) => Promise<void>;
}

/** 人が頼んだ確認と、その様子。 */
const createPersonCheck = (current: AppVersion, findNewer: () => Promise<void>) => {
  let last: AppUpdateCheck = { count: UpdateCheckCountSchema.parse(0), current, state: "idle" };
  return {
    read: (): AppUpdateCheck => last,
    /** 人が押したら、今すぐ新しい版を探す。待たずに戻り、様子は read で読む。 */
    start: (): void => {
      if (last.state === "checking") {
        return;
      }
      const count = UpdateCheckCountSchema.parse(last.count + 1);
      last = { count, current, state: "checking" };
      runInBackground(
        async () => {
          await findNewer();
          last = { count, current, state: "checked" };
        },
        () => {
          // つながらないことは、画面で知らせる。
          last = { count, current, state: "failed" };
        },
      );
    },
  };
};

/** 新しい版を探し、人が押したら入れて、起動し直す。 */
export const createUpdates = ({
  clock,
  current,
  failed,
  isBusy,
  onError,
  releases,
  restart,
}: UpdatesOptions) => {
  const lifetime = new AbortController();
  let update: AppUpdate | undefined =
    failed === undefined ? undefined : { state: "failed", version: failed };
  const isRunning = () => update?.state === "installing" || update?.state === "waiting";

  const findNewer = async () => {
    const version = await releases.findLatest();
    if (isNewer(version, current) && !isRunning() && update?.version !== version) {
      update = { state: "available", version };
    }
  };

  const personCheck = createPersonCheck(current, findNewer);

  const checkQuietly = () => {
    runInBackground(findNewer, () => {
      // ネットにつながっていなくても使えるので、探せなくても知らせない。
    });
  };

  const waitForAi = async (version: AppVersion) => {
    update = { state: "waiting", version };
    // 1回ずつ間をあけて確かめる。
    // oxlint-disable-next-line no-await-in-loop
    while (!lifetime.signal.aborted && (await isBusy())) {
      // oxlint-disable-next-line no-await-in-loop
      await clock.sleep(busyInterval);
    }
  };

  const run = async (version: AppVersion) => {
    try {
      const cliPath = await releases.install(version);
      await waitForAi(version);
      if (!lifetime.signal.aborted) {
        await restart(version, cliPath);
      }
    } catch (error) {
      update = { state: "failed", version };
      onError(error);
    }
  };

  return {
    check: personCheck.start,
    read: (): AppUpdate | undefined => update,
    readCheck: personCheck.read,
    /** 画面に出している版に更新する。続けて押されても、1回だけ動かす。 */
    start: (): void => {
      if (update === undefined || isRunning()) {
        return;
      }
      const { version } = update;
      update = { state: "installing", version };
      runInBackground(async () => {
        await run(version);
      }, onError);
    },
    /** 新しい版を探し始める。返した関数で止める。 */
    watch: (): (() => void) => {
      checkQuietly();
      const stopTimer = clock.repeat(checkInterval, checkQuietly);
      return () => {
        lifetime.abort();
        stopTimer();
      };
    },
  };
};

export type Updates = ReturnType<typeof createUpdates>;
