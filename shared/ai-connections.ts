import { z } from "zod";
import { AiActivitySchema } from "./ai-activity.ts";
import { AiCallsSchema } from "./ai-calls.ts";
import { AppUpdateCheckSchema, AppUpdateSchema } from "./app-update.ts";
import { ScheduleBoardSchema } from "./schedules.ts";
import { ConfirmedThreadSchema, UnconfirmedThreadSchema } from "./unconfirmed-thread.ts";
import { unsentFields } from "./unsent-comments.ts";
import {
  AiInstructionsSchema,
  AiNameSchema,
  CommentIdSchema,
  CommentLinesSchema,
  SyncedFileNameSchema,
} from "./values.ts";

/** コメントを待っているか、対応している AI。名乗らない AI には、名前がない。 */
const AiPresenceSchema = z
  .object({
    /** 画面から呼んだ AI だけが、対応しているあいだに知らせる。 */
    activity: AiActivitySchema.optional(),
    name: AiNameSchema.optional(),
    state: z.enum(["waiting", "working"]),
  })
  .readonly();
export type AiPresence = z.infer<typeof AiPresenceSchema>;

/** AI の作業が途中で止まった会話。last は、止まったときの最後の発言。 */
const InterruptedThreadSchema = z
  .object({
    ai: AiNameSchema,
    last: CommentIdSchema,
    name: SyncedFileNameSchema,
    thread: CommentIdSchema,
  })
  .readonly();
export type InterruptedThread = z.infer<typeof InterruptedThreadSchema>;

/** 止まった作業を再開する。text は、会話に足す、再開を頼む言葉の行。 */
const ResumeRequestSchema = z
  .object({ name: SyncedFileNameSchema, text: CommentLinesSchema, thread: CommentIdSchema })
  .readonly();
export type ResumeRequest = z.infer<typeof ResumeRequestSchema>;

export const ResumeMessageSchema = z
  .object({ data: ResumeRequestSchema, type: z.literal("resume-ai") })
  .readonly();

/** 画面が、いつも最新のものを覚えておく、サーバーの様子。 */
export const aiConnectionFields = {
  ais: z.array(AiPresenceSchema).readonly(),
  calls: AiCallsSchema,
  ...unsentFields,
  /** コメントのたびに、AI へ渡す指示。 */
  instructions: AiInstructionsSchema,
  interrupted: z.array(InterruptedThreadSchema).readonly(),
  /** 決まった時刻に AI へ頼む予定と、動かした記録。 */
  schedules: ScheduleBoardSchema,
  unconfirmed: z.array(UnconfirmedThreadSchema).readonly(),
  /** 新しい版があるときだけ届く。 */
  update: AppUpdateSchema.optional(),
  /** 開発サーバーでは更新しないので、届かない。 */
  updateCheck: AppUpdateCheckSchema.optional(),
};
export const AiConnectionsSchema = z.object(aiConnectionFields).readonly();
export type AiConnections = z.infer<typeof AiConnectionsSchema>;

/** 待っている会話（unconfirmed）を人が確かめたので、AI に渡してよい。 */
export const ConfirmMessageSchema = z
  .object({ data: ConfirmedThreadSchema, type: z.literal("confirm-comments") })
  .readonly();
