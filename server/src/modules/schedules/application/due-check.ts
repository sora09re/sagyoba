import type { Clock } from "../../../shared/clock.ts";
import { findDueSchedules, toTrigger } from "../domain/due-schedules.ts";
import type { DueSchedule } from "../domain/due-schedules.ts";
import type { ScheduleRepository } from "./ports.ts";
import type { ScheduleRunner } from "./schedule-runner.ts";

interface DueCheckOptions {
  readonly clock: Clock;
  readonly repository: ScheduleRepository;
  readonly runner: Pick<ScheduleRunner, "run" | "signal">;
}

/** 時刻が来ていて、まだだれも動かしていない予定を1つ引き受ける。 */
const claimNext = async ({
  clock,
  repository,
  runner,
}: DueCheckOptions): Promise<DueSchedule | undefined> => {
  const schedules = runner.signal.aborted ? [] : await repository.readSchedules();
  let claimed: DueSchedule | undefined;
  for (const next of findDueSchedules(schedules, clock.now())) {
    // 先に来たものから、順に確かめる。
    // oxlint-disable-next-line no-await-in-loop
    if (await repository.claim(next.schedule.id, next.due)) {
      claimed = next;
      break;
    }
  }
  return claimed;
};

/** 時刻が来ている予定を、なくなるまで順に動かす。返した関数を、決まった間隔で呼ぶ。 */
export const createDueCheck = (options: DueCheckOptions) => {
  const { clock, runner } = options;
  let isChecking = false;
  return async (): Promise<void> => {
    // 動かしているあいだに時刻が来たものは、終わってから確かめる。
    if (isChecking) {
      return;
    }
    isChecking = true;
    try {
      let next = await claimNext(options);
      while (next !== undefined) {
        const claimed = next;
        // oxlint-disable-next-line no-await-in-loop
        await runner.run(claimed.schedule, () => toTrigger(claimed, clock.now()));
        // 動かしているあいだに予定が変わることがあるので、読み直す。
        // oxlint-disable-next-line no-await-in-loop
        next = await claimNext(options);
      }
    } finally {
      isChecking = false;
    }
  };
};
