import { z } from "zod";
import { AppVersionSchema } from "./values.ts";

/** 新しい版への更新の様子。waiting は、AI の返事が終わるのを待っている。 */
export const AppUpdateSchema = z
  .object({
    state: z.enum(["available", "failed", "installing", "waiting"]),
    version: AppVersionSchema,
  })
  .readonly();
export type AppUpdate = z.infer<typeof AppUpdateSchema>;

/** 新しい版の確認を頼んだ回数。 */
export const UpdateCheckCountSchema = z.number().int().nonnegative().brand<"UpdateCheckCount">();

/** 人が頼んだ、新しい版の確認の様子。idle は、まだ頼んでいない。checked は、調べ終えた。新しい版があれば、AppUpdate で届く。 */
export const AppUpdateCheckSchema = z
  .object({
    /** 結果が前と同じでも、前との違いが分かり、調べ終えたことが画面に届く。 */
    count: UpdateCheckCountSchema,
    current: AppVersionSchema,
    state: z.enum(["checked", "checking", "failed", "idle"]),
  })
  .readonly();
export type AppUpdateCheck = z.infer<typeof AppUpdateCheckSchema>;
