import { toLatestDue } from "#shared/schedule-times.ts";
import type { Schedule, ScheduleRun } from "#shared/schedules.ts";
import { InstantSchema } from "../../../shared/values.ts";
import type { Instant } from "../../../shared/values.ts";

/** これより遅れたら、時刻どおりではなく、後から動かしたことにする。 */
const lateMilliseconds = 5 * 60_000;

export interface DueSchedule {
  readonly due: Instant;
  readonly schedule: Schedule;
}

/** 時刻が来ている予定。先に来たものから並べる。作るか変えるより前の時刻の分は含めない。 */
export const findDueSchedules = (
  schedules: readonly Schedule[],
  now: Instant,
): readonly DueSchedule[] =>
  schedules
    .flatMap((schedule) => {
      const due = schedule.state === "on" ? toLatestDue(schedule, new Date(now)) : undefined;
      return due === undefined || due.getTime() < Date.parse(schedule.since)
        ? []
        : [{ due: InstantSchema.parse(due.getTime()), schedule }];
    })
    .toSorted((one, other) => one.due - other.due);

/** くり返す予定は、すぐ次の分が来るので、遅れたことにしない。 */
export const toTrigger = ({ due, schedule }: DueSchedule, now: Instant): ScheduleRun["trigger"] =>
  schedule.interval === undefined && now - due > lateMilliseconds ? "late" : "on-time";
