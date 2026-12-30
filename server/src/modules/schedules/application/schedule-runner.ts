import type { Schedule, ScheduleId, ScheduleRun } from "#shared/schedules.ts";
import type { FolderPath } from "#shared/values.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";
import { runSchedule } from "./run-schedule.ts";
import type { RunScheduleOptions } from "./run-schedule.ts";

interface RunningSchedule {
  readonly abort: AbortController;
  readonly folder: FolderPath;
  readonly id: ScheduleId;
}

/**
 * 予定を1つずつ順に動かし、途中で止められるようにする。
 * 朝の分を夕方の分が読むことがあるので、いくつ来ていても、同時には動かさない。
 */
export const createScheduleRunner = (options: RunScheduleOptions) => {
  const { folders, repository } = options;
  const runInOrder = createRunInOrder();
  const lifetime = new AbortController();
  const requested = new Set<ScheduleId>();
  let running: RunningSchedule | undefined;

  /** 終わるまで待つ。順番を待つことがあるので、きっかけは動かすときに決める。 */
  const run = async (
    schedule: Schedule,
    toTrigger: () => ScheduleRun["trigger"],
  ): Promise<void> => {
    await runInOrder(async () => {
      if (lifetime.signal.aborted) {
        return;
      }
      const abort = new AbortController();
      const folder = await folders.readChosen();
      running = { abort, folder, id: schedule.id };
      const signal = AbortSignal.any([abort.signal, lifetime.signal]);
      try {
        await runSchedule(options, { folder, schedule, signal, trigger: toTrigger() });
      } finally {
        running = undefined;
      }
    });
  };

  return {
    isRunning: (): boolean => running !== undefined,
    run,
    /** 人が押したら動かす。続けて押されても、1回だけ動かす。 */
    runNow: async (id: ScheduleId): Promise<void> => {
      if (running?.id === id || requested.has(id)) {
        return;
      }
      requested.add(id);
      try {
        const schedules = await repository.readSchedules();
        const schedule = schedules.find((saved) => saved.id === id);
        if (schedule !== undefined) {
          await run(schedule, () => "manual");
        }
      } finally {
        requested.delete(id);
      }
    },
    signal: lifetime.signal,
    stop: (id: ScheduleId): void => {
      if (running?.id === id) {
        running.abort.abort();
      }
    },
    /** もう動かさない。 */
    stopAll: (): void => {
      lifetime.abort();
    },
    stopIn: (folder: FolderPath): void => {
      if (running?.folder === folder) {
        running.abort.abort();
      }
    },
  };
};

export type ScheduleRunner = ReturnType<typeof createScheduleRunner>;
