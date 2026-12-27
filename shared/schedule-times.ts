import { LocalDaySchema, WeekdaySchema } from "./schedules.ts";
import type { LocalDay, ScheduleDraft } from "./schedules.ts";

type ScheduleTimes = Pick<ScheduleDraft, "date" | "days" | "interval" | "lastDay" | "time">;

/** 前後1週間を見れば、どの曜日の予定も1回は見つかる。 */
const nearbyDays = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export const toLocalDay = (date: Date): LocalDay =>
  LocalDaySchema.parse(
    [
      String(date.getFullYear()).padStart(4, "0"),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-"),
  );

const toTimeOn = (day: Date, time: ScheduleDraft["time"]): Date => {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours ?? 0, minutes ?? 0);
};

/** 1回だけ動かす時刻。 */
const toOnlyDue = (date: LocalDay, time: ScheduleDraft["time"]): Date => {
  const [year, month, day] = date.split("-").map(Number);
  return toTimeOn(new Date(year ?? 0, (month ?? 1) - 1, day ?? 1), time);
};

/** 動かす日の、予定の時刻をすべて。 */
export const toDuesOn = (
  day: Date,
  { interval, time }: Pick<ScheduleTimes, "interval" | "time">,
): readonly Date[] => {
  const first = toTimeOn(day, time);
  if (interval === undefined) {
    return [first];
  }
  const step = interval.minutes * 60_000;
  const length = toTimeOn(day, interval.until).getTime() - first.getTime();
  return Array.from(
    { length: Math.max(0, Math.floor(length / step) + 1) },
    (_, index) => new Date(first.getTime() + index * step),
  );
};

/** now から offset 日だけ前（-1）か後（1）の日の、予定の時刻をすべて。動かさない日なら空。 */
const toDues = (
  times: ScheduleTimes,
  now: Date,
  offset: (typeof nearbyDays)[number],
  direction: -1 | 1,
): readonly Date[] => {
  const { days, lastDay } = times;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + direction * offset);
  const isInPeriod = lastDay === undefined || toLocalDay(day) <= lastDay;
  return isInPeriod && days.includes(WeekdaySchema.parse(day.getDay())) ? toDuesOn(day, times) : [];
};

/** 今までに来た、いちばん新しい予定の時刻。何回分過ぎていても、1つだけになる。 */
export const toLatestDue = (times: ScheduleTimes, now: Date): Date | undefined => {
  if (times.date !== undefined) {
    const due = toOnlyDue(times.date, times.time);
    return due <= now ? due : undefined;
  }
  return nearbyDays
    .map((offset) => toDues(times, now, offset, -1).findLast((due) => due <= now))
    .find((due) => due !== undefined);
};

/** 次に来る予定の時刻。もう動かなければ undefined。 */
export const toNextDue = (times: ScheduleTimes, now: Date): Date | undefined => {
  if (times.date !== undefined) {
    const due = toOnlyDue(times.date, times.time);
    return due > now ? due : undefined;
  }
  return nearbyDays
    .map((offset) => toDues(times, now, offset, 1).find((due) => due > now))
    .find((due) => due !== undefined);
};
