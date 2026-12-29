import { aiKinds, type AiKind } from "#shared/ai-settings.ts";
import { toDuesOn, toLocalDay, toNextDue } from "#shared/schedule-times.ts";
import {
  ScheduleDraftSchema,
  ScheduleTimesSchema,
  type Schedule,
  type ScheduleDraft,
  type Weekday,
} from "#shared/schedules.ts";
import type { AiCalls } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { readAiSettings } from "../../model/workspace/ai-settings";
import {
  toAiSettings,
  toAiSettingsDraft,
  type AiSettingsDraft,
} from "../../model/workspace/ai-settings-draft";
import { everyDay, workdays } from "./schedule-labels";

/** 入力している途中の予定。 */
export type ScheduleInput = {
  readonly ai: AiSettingsDraft;
  /** 1回だけ動かす日。 */
  readonly date: string;
  readonly days: readonly Weekday[];
  readonly id: string;
  readonly kind: AiKind;
  readonly lastDay: string;
  /** くり返す間隔（分）。 */
  readonly minutes: number;
  readonly prompt: string;
  readonly repeat: "daily" | "interval" | "once";
  readonly state: Schedule["state"];
  readonly time: string;
  readonly title: string;
  /** くり返すのをやめる時刻。 */
  readonly until: string;
};

type ScheduleTemplate = Pick<ScheduleInput, "days" | "prompt" | "repeat" | "time" | "title">;

/** よく使う頼み方。入れた後に、書き換えて使う。 */
export const scheduleTemplates: readonly ScheduleTemplate[] = [
  {
    days: everyDay,
    prompt: t(
      "昨日の振り返りノートと、このプロジェクトの最近の Git の履歴を読んで、今日やることのカンバンを「今日のカンバン.md」に作ってください。前のカンバンがあれば、終わっていないカードを「未着手」に残してください。",
    ),
    repeat: "daily",
    time: "09:00",
    title: t("朝のカンバン"),
  },
  {
    days: everyDay,
    prompt: t(
      "「今日のカンバン.md」と今日の Git の履歴を読んで、今日の振り返りを「振り返り 日付.md」に書いてください。できたこと、残ったこと、明日最初にやることを短くまとめてください。",
    ),
    repeat: "daily",
    time: "18:00",
    title: t("夕方の振り返り"),
  },
  {
    days: workdays.slice(-1),
    prompt: t(
      "この1週間の振り返りノートと Git の履歴を読んで、「週のまとめ 日付.md」に要約してください。進んだこと、止まっていること、来週に回すことに分けてください。",
    ),
    repeat: "daily",
    time: "16:00",
    title: t("週のまとめ"),
  },
];

const newTimes = { date: "", minutes: 60, until: "18:00" } as const;

export function toNewInput({ kinds }: Pick<AiCalls, "kinds">): ScheduleInput {
  const kind = kinds[0] ?? aiKinds[0];
  return {
    ...newTimes,
    ai: toAiSettingsDraft(readAiSettings(kind)),
    days: everyDay,
    id: crypto.randomUUID(),
    kind,
    lastDay: "",
    prompt: "",
    repeat: "daily",
    state: "on",
    time: "09:00",
    title: "",
  };
}

export function toInput(schedule: Schedule): ScheduleInput {
  const { date, days, id, interval, kind, lastDay, prompt, settings, state, time, title } =
    schedule;
  return {
    ...newTimes,
    ...interval,
    ai: toAiSettingsDraft(settings),
    date: date ?? "",
    days,
    id,
    kind,
    lastDay: lastDay ?? "",
    prompt,
    repeat: toRepeatKind(schedule),
    state,
    time,
    title,
  };
}

function toRepeatKind({ date, interval }: Schedule): ScheduleInput["repeat"] {
  if (date !== undefined) return "once";
  return interval === undefined ? "daily" : "interval";
}

/** 1回だけにしたときの、はじめの日。今日の時刻が過ぎていれば、明日にする。 */
export function toFirstDate(time: string, now = new Date()): string {
  const clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const days = time > clock ? 0 : 1;
  return toLocalDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
}

/** 1回だけの日時が、もう過ぎているか。入力の途中なら、まだ何も言わない。 */
export function isPastTime(date: string, time: string, now = new Date()): boolean {
  return date !== "" && time !== "" && new Date(`${date}T${time}`) <= now;
}

/** 複製の元と見分けられる名前にした、別の予定。名前は、入力できる長さに収める。 */
export function toCopiedInput(schedule: Schedule): ScheduleInput {
  const title = t("{0} のコピー", schedule.title.slice(0, 70));
  return Object.assign({}, toInput(schedule), { id: crypto.randomUUID(), title });
}

/** くり返すとき、1日に何回動くか。入力の途中なら 0。 */
export function toCountPerDay({
  minutes,
  time,
  until,
}: Pick<ScheduleInput, "minutes" | "time" | "until">): number {
  const { data } = ScheduleTimesSchema.safeParse({ interval: { minutes, until }, time });
  return data === undefined ? 0 : toDuesOn(new Date(), data).length;
}

/** 動かし方で使う欄だけを残す。 */
function toTimes({ date, lastDay, minutes, repeat, until }: ScheduleInput) {
  if (repeat === "once") return { date };
  return {
    interval: repeat === "interval" ? { minutes, until } : undefined,
    lastDay: lastDay === "" ? undefined : lastDay,
  };
}

/** 保存できる形にする。足りないものや、使えないものがあれば undefined。 */
export function toScheduleDraft(
  input: ScheduleInput,
  models: AiCalls["models"],
): ScheduleDraft | undefined {
  const { ai, days, id, kind, prompt, state, time, title } = input;
  const { data } = ScheduleDraftSchema.safeParse({
    ...toTimes(input),
    days,
    id,
    kind,
    prompt,
    settings: toAiSettings(ai, models[kind]),
    state,
    time,
    title,
  });
  return data !== undefined && canRun(data) ? data : undefined;
}

/** 過ぎた日時の1回だけの予定や、終わりが始まりより前のくり返しは、1回も動かない。 */
function canRun(draft: ScheduleDraft): boolean {
  const now = new Date();
  return draft.date === undefined
    ? toDuesOn(now, draft).length > 0
    : toNextDue(draft, now) !== undefined;
}
