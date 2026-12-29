import type { ScheduleBoard, ScheduleChange, ScheduleDraft } from "#shared/schedules.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import { MillisecondsSchema, toWrittenAt } from "../../../shared/values.ts";
import { putSchedule } from "../domain/saved-schedules.ts";
import { createDueCheck } from "./due-check.ts";
import type { RunScheduleOptions } from "./run-schedule.ts";
import { createScheduleRunner } from "./schedule-runner.ts";

/** 時刻が来たかを確かめる間隔。 */
const checkInterval = MillisecondsSchema.parse(5000);

type SchedulesOptions = RunScheduleOptions & { readonly onError: (error: unknown) => void };

/**
 * 決まった時刻に AI へ頼む予定。Sagyoba を開いているあいだだけ動く。
 * 閉じていたあいだに過ぎた分は、何回分でも、次に開いたときに1回だけ動かす。
 */
export const createSchedules = ({ onError, ...options }: SchedulesOptions) => {
  const { clock, repository } = options;
  const runner = createScheduleRunner(options);
  const check = createDueCheck({ clock, repository, runner });

  const save = async (draft: ScheduleDraft) => {
    const now = toWrittenAt(clock.now());
    await repository.updateSchedules((schedules) => putSchedule(schedules, draft, now));
  };

  return {
    /** 今すぐ動かすときは、終わるまで待つ。 */
    change: async (change: ScheduleChange): Promise<void> => {
      switch (change.action) {
        case "delete": {
          await repository.updateSchedules((all) => all.filter(({ id }) => id !== change.id));
          runner.stop(change.id);
          break;
        }
        case "run": {
          await runner.runNow(change.id);
          break;
        }
        case "save": {
          await save(change.schedule);
          break;
        }
        case "stop": {
          runner.stop(change.id);
          break;
        }
        // no default
      }
    },
    isRunning: runner.isRunning,
    read: async (): Promise<ScheduleBoard> => {
      const [runs, schedules] = await Promise.all([
        repository.readRuns(),
        repository.readSchedules(),
      ]);
      return { runs, schedules };
    },
    /** 時刻を確かめ始める。返した関数で、動いている AI も一緒に止める。 */
    start: (): (() => void) => {
      runInBackground(check, onError);
      const stopTimer = clock.repeat(checkInterval, () => {
        runInBackground(check, onError);
      });
      return () => {
        stopTimer();
        runner.stopAll();
      };
    },
    /** 許可を取り消したフォルダで動いているものを止める。 */
    stopIn: runner.stopIn,
  };
};

export type Schedules = ReturnType<typeof createSchedules>;
