import { z } from "zod";
import { AiActivitySchema } from "./ai-activity.ts";
import { AiCallsSchema } from "./ai-calls.ts";
import { AppUpdateSchema } from "./app-update.ts";
import { ScheduleBoardSchema } from "./schedules.ts";
import { ConfirmedThreadSchema, UnconfirmedThreadSchema } from "./unconfirmed-thread.ts";
import { unsentFields } from "./unsent-comments.ts";
import { AiInstructionsSchema, AiNameSchema } from "./values.ts";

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

/** 画面が、いつも最新のものを覚えておく、サーバーの様子。 */
export const aiConnectionFields = {
  ais: z.array(AiPresenceSchema).readonly(),
  calls: AiCallsSchema,
  ...unsentFields,
  /** コメントのたびに、AI へ渡す指示。 */
  instructions: AiInstructionsSchema,
  /** 決まった時刻に AI へ頼む予定と、動かした記録。 */
  schedules: ScheduleBoardSchema,
  unconfirmed: z.array(UnconfirmedThreadSchema).readonly(),
  /** 新しい版があるときだけ届く。 */
  update: AppUpdateSchema.optional(),
};
export const AiConnectionsSchema = z.object(aiConnectionFields).readonly();
export type AiConnections = z.infer<typeof AiConnectionsSchema>;

/** 待っている会話（unconfirmed）を人が確かめたので、AI に渡してよい。 */
export const ConfirmMessageSchema = z
  .object({ data: ConfirmedThreadSchema, type: z.literal("confirm-comments") })
  .readonly();
