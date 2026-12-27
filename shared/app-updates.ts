import { z } from "zod";
import { AppVersionSchema } from "./values.ts";

/** 動いている Sagyoba。canInstall は、画面から新しい版にできるか（npx で起動したときだけ）。 */
export const AppInfoSchema = z
  .object({ canInstall: z.boolean(), version: AppVersionSchema })
  .readonly();
export type AppInfo = z.infer<typeof AppInfoSchema>;

/** 新しい版があるか確かめる、新しい版にする。入れる版は、画面からは決めない。 */
export const UpdateRequestSchema = z.object({ action: z.enum(["check", "install"]) }).readonly();
export type UpdateRequest = z.infer<typeof UpdateRequestSchema>;

/** 確かめた結果か、できなかったこと。新しい版にできたときは、サーバーが起動し直すので届かない。 */
export const UpdateStatusSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("available"), version: AppVersionSchema }).readonly(),
  z.object({ kind: z.enum(["check-failed", "install-failed", "latest"]) }).readonly(),
]);
export type UpdateStatus = z.infer<typeof UpdateStatusSchema>;
