import { aiLabels } from "#shared/ai-settings.ts";
import { toLocalDay, toNextDue } from "#shared/schedule-times.ts";
import {
  WeekdaySchema,
  type RunOutcome,
  type Schedule,
  type ScheduleRun,
  type Weekday,
} from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import { toUpdatedAtLabel } from "../../model/workspace/updated-at-label";

/** 月曜から並べる。 */
export const weekdayChoices: readonly { readonly day: Weekday; readonly label: string }[] = [
  { day: WeekdaySchema.parse(1), label: t("月") },
  { day: WeekdaySchema.parse(2), label: t("火") },
  { day: WeekdaySchema.parse(3), label: t("水") },
  { day: WeekdaySchema.parse(4), label: t("木") },
  { day: WeekdaySchema.parse(5), label: t("金") },
  { day: WeekdaySchema.parse(6), label: t("土") },
  { day: WeekdaySchema.parse(0), label: t("日") },
];

export const everyDay = weekdayChoices.map(({ day }) => day);
export const workdays = everyDay.slice(0, 5);

export type Repeat = "chosen" | "daily" | "workdays";

export function toRepeat(days: readonly Weekday[]): Repeat {
  if (days.length === everyDay.length) return "daily";
  const isWorkdays = days.length === workdays.length && workdays.every((day) => days.includes(day));
  return isWorkdays ? "workdays" : "chosen";
}

/** 「Claude opus・2027-01-31 まで」のような、日時のほかの中身。 */
export function toScheduleLabel({
  interval,
  kind,
  lastDay,
  settings,
}: Pick<Schedule, "interval" | "kind" | "lastDay" | "settings">): string {
  return [
    interval === undefined
      ? undefined
      : t("{0}、{1} まで", toIntervalLabel(interval.minutes), interval.until),
    lastDay === undefined ? undefined : t("{0} まで", lastDay),
    [aiLabels[kind], settings.model, settings.effort].filter(Boolean).join(" "),
  ]
    .filter((part) => part !== undefined)
    .join("・");
}

export function toDaysLabel(days: readonly Weekday[]): string {
  const repeat = toRepeat(days);
  if (repeat === "daily") return t("毎日");
  if (repeat === "workdays") return t("平日");
  return weekdayChoices
    .filter(({ day }) => days.includes(day))
    .map(({ label }) => label)
    .join(t("、"));
}

/** くり返す間隔。 */
export function toIntervalLabel(minutes: number): string {
  if (minutes < 60) return t("{0}分ごと", minutes);
  return minutes === 60 ? t("1時間ごと") : t("{0}時間ごと", minutes / 60);
}

/** 次にいつ動くか。 */
export function toNextLabel(schedule: Schedule, now = new Date()): string {
  if (schedule.state === "off") return t("オフ");
  const next = toNextDue(schedule, now);
  if (next === undefined) return t("実行期間が終了しました");
  const day = toDayLabel(next, now);
  if (schedule.date !== undefined) return t("{0} に1回だけ", day);
  // くり返すときは、大きく出している時刻が、次の時刻とは限らない。
  return schedule.interval === undefined
    ? t("次回 {0}", day)
    : t("次回 {0}", `${day} ${next.getHours()}:${String(next.getMinutes()).padStart(2, "0")}`);
}

/** 近い日は、日付より早く分かる言い方にする。1日に1回の予定の時刻は、別に大きく出している。 */
function toDayLabel(date: Date, now: Date): string {
  const day = toLocalDay(date);
  if (day === toLocalDay(now)) return t("今日");
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (day === toLocalDay(tomorrow)) return t("明日");
  const weekday = weekdayChoices.find((choice) => Number(choice.day) === date.getDay())?.label;
  return `${date.getMonth() + 1}/${date.getDate()} (${weekday ?? ""})`;
}

const outcomeLabels: Readonly<Record<RunOutcome["kind"], string>> = {
  failed: t("失敗"),
  finished: t("完了"),
  interrupted: t("途中で終了"),
  running: t("実行中"),
  stopped: t("中止"),
};

export const toOutcomeLabel = ({ outcome }: ScheduleRun): string => outcomeLabels[outcome.kind];

/** 「12/22 9:00・3分・遅れて実行」のような、いつ動いたか。 */
export function toRunTimeLabel({ outcome, startedAt, trigger }: ScheduleRun): string {
  const triggerLabel = {
    late: t("遅れて実行"),
    manual: t("手動で実行"),
    "on-time": undefined,
  }[trigger];
  const duration = "endedAt" in outcome ? toDurationLabel(startedAt, outcome.endedAt) : undefined;
  return [toUpdatedAtLabel(startedAt), duration, triggerLabel]
    .filter((part) => part !== undefined)
    .join("・");
}

function toDurationLabel(startedAt: string, endedAt: string): string {
  const seconds = Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000));
  return seconds < 60 ? t("{0}秒", seconds) : t("{0}分", Math.round(seconds / 60));
}
