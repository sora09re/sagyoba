/** 決まった時刻に AI へ頼む予定と、動かした記録。 */
import { z } from "zod";
import { AiKindSchema, AiSettingsSchema } from "./ai-settings.ts";
import { CommentTextSchema, orMissing, SyncedFileNameSchema, WrittenAtSchema } from "./values.ts";

/** 予定と記録を指す ID。ファイルの名前にも使うので、短い英数字だけにする。 */
const ScheduleIdSchema = z
  .string()
  .regex(/^[\w-]{1,64}$/u)
  .brand<"ScheduleId">();
export type ScheduleId = z.infer<typeof ScheduleIdSchema>;

export const ScheduleRunIdSchema = z
  .string()
  .regex(/^[\w-]{1,64}$/u)
  .brand<"ScheduleRunId">();

const ScheduleTitleSchema = z.string().trim().min(1).max(80).brand<"ScheduleTitle">();

/** 予定の時刻に、AI へ頼む文。 */
const SchedulePromptSchema = z.string().trim().min(1).max(10_000).brand<"SchedulePrompt">();

/** 曜日。日曜が 0。 */
export const WeekdaySchema = z.int().min(0).max(6).brand<"Weekday">();
export type Weekday = z.infer<typeof WeekdaySchema>;

/** この PC の時刻。「09:00」のように書く。 */
export const TimeOfDaySchema = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u)
  .brand<"TimeOfDay">();

/** この PC の日付。「2026-01-31」のように書く。 */
export const LocalDaySchema = z
  .string()
  .regex(/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/u)
  .brand<"LocalDay">();
export type LocalDay = z.infer<typeof LocalDaySchema>;

/** くり返す間隔（分）。 */
export const intervalMinutes = [15, 30, 60, 120, 180, 240, 360] as const;

/** 1日の中でくり返す。始まりは、予定の時刻。 */
const ScheduleIntervalSchema = z
  .object({
    minutes: z.literal(intervalMinutes),
    /** この時刻まで。始まりより前なら、1回も動かない。 */
    until: TimeOfDaySchema,
  })
  .readonly();

const draftFields = {
  /** この日に1回だけ動かす。あれば、曜日、間隔、終了日は使わない。 */
  date: LocalDaySchema.optional(),
  days: z.array(WeekdaySchema).min(1).max(7).readonly(),
  id: ScheduleIdSchema,
  /** なければ、1日に1回動かす。 */
  interval: ScheduleIntervalSchema.optional(),
  kind: AiKindSchema,
  /** この日まで動かす。なければ、ずっと続ける。 */
  lastDay: LocalDaySchema.optional(),
  prompt: SchedulePromptSchema,
  settings: AiSettingsSchema,
  state: z.enum(["off", "on"]),
  time: TimeOfDaySchema,
  title: ScheduleTitleSchema,
};

/** 1日のうちの、動かす時刻。 */
export const ScheduleTimesSchema = z
  .object({ interval: draftFields.interval, time: draftFields.time })
  .readonly();

/** 画面で決めた予定。 */
export const ScheduleDraftSchema = z.object(draftFields).readonly();
export type ScheduleDraft = z.infer<typeof ScheduleDraftSchema>;

/** 保存した予定。since より前の時刻の分は、過ぎていても動かさない。 */
export const ScheduleSchema = z.object({ ...draftFields, since: WrittenAtSchema }).readonly();
export type Schedule = z.infer<typeof ScheduleSchema>;

/** 動かせなかった理由。 */
export const RunFailureSchema = z
  .string()
  .trim()
  .min(1)
  .transform((text) => text.slice(0, 600))
  .brand<"RunFailure">();
export type RunFailure = z.infer<typeof RunFailureSchema>;

const endedFields = {
  endedAt: WrittenAtSchema,
  /** 動いているあいだに、新しくできたか、中身が変わったファイル。 */
  files: z.array(SyncedFileNameSchema).readonly(),
};

const RunOutcomeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("running") }).readonly(),
  /** text は、AI の最後の言葉。 */
  z
    .object({ ...endedFields, kind: z.literal("finished"), text: orMissing(CommentTextSchema) })
    .readonly(),
  z.object({ ...endedFields, kind: z.literal("failed"), reason: RunFailureSchema }).readonly(),
  /** 人が止めたか、Sagyoba を閉じた。 */
  z.object({ ...endedFields, kind: z.literal("stopped") }).readonly(),
  /** 終わりを書く前に、Sagyoba が落ちた。 */
  z.object({ kind: z.literal("interrupted") }).readonly(),
]);
export type RunOutcome = z.infer<typeof RunOutcomeSchema>;

/** 予定を1回動かした記録。予定を消しても残るので、名前も写しておく。 */
export const ScheduleRunSchema = z
  .object({
    id: ScheduleRunIdSchema,
    outcome: RunOutcomeSchema,
    schedule: ScheduleIdSchema,
    startedAt: WrittenAtSchema,
    title: ScheduleTitleSchema,
    /** late は、閉じていたあいだなどに過ぎた分を、後から動かしたもの。manual は、人が今すぐ動かしたもの。 */
    trigger: z.enum(["late", "manual", "on-time"]),
  })
  .readonly();
export type ScheduleRun = z.infer<typeof ScheduleRunSchema>;

/** 予定の数の上限。押し間違いや誤った操作で、たくさん動かさないため。 */
export const maxSchedules = 20;

/** 画面に出す、予定と記録。記録は新しい順。 */
export const ScheduleBoardSchema = z
  .object({
    runs: z.array(ScheduleRunSchema).readonly(),
    schedules: z.array(ScheduleSchema).readonly(),
  })
  .readonly();
export type ScheduleBoard = z.infer<typeof ScheduleBoardSchema>;

/** 予定を変える。run は今すぐ動かす。stop は動いているものを止める。 */
export const ScheduleChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), schedule: ScheduleDraftSchema }).readonly(),
  z.object({ action: z.enum(["delete", "run", "stop"]), id: ScheduleIdSchema }).readonly(),
]);
export type ScheduleChange = z.infer<typeof ScheduleChangeSchema>;
