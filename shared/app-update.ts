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
