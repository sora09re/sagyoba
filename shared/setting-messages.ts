/** 設定で見る、ごみ箱と新しい版の、画面とサーバーのやり取り。 */
import { z } from "zod";
import { AppInfoSchema, UpdateRequestSchema, UpdateStatusSchema } from "./app-updates.ts";
import { TrashChangeSchema, TrashStatusSchema } from "./trash.ts";

export const appFields = { app: AppInfoSchema };

/** ごみ箱の様子を読む、空にする、消すまでの日数を変える。 */
export const TrashChangeMessageSchema = z
  .object({ data: TrashChangeSchema, type: z.literal("trash") })
  .readonly();

/** ごみ箱の様子。 */
export const TrashStatusMessageSchema = z
  .object({ data: TrashStatusSchema, type: z.literal("trash") })
  .readonly();

/** 新しい版があるか確かめる、新しい版にする。 */
export const UpdateRequestMessageSchema = z
  .object({ data: UpdateRequestSchema, type: z.literal("update") })
  .readonly();

/** 新しい版があるか確かめた結果か、できなかったこと。 */
export const UpdateStatusMessageSchema = z
  .object({ data: UpdateStatusSchema, type: z.literal("update") })
  .readonly();
