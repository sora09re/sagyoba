import { randomBytes, timingSafeEqual } from "node:crypto";
import { SyncKeySchema, toSyncSubprotocol } from "#shared/values.ts";
import type { SyncKey } from "#shared/values.ts";

/** 推測できない合言葉（256ビット）を作る。 */
export const createSyncKey = (): SyncKey =>
  SyncKeySchema.parse(randomBytes(32).toString("base64url"));

/** 起動し直すときに、前の合言葉を渡す環境変数。コマンドの引数は、同じ PC のほかのユーザーにも見える。 */
export const syncKeyVariable = "SAGYOBA_SYNC_KEY";

/** 起動し直す前の合言葉を受け継ぐ。なければ作る。画面から呼ぶ AI に渡らないよう、環境変数からは消す。 */
export const takeSyncKey = (environment: NodeJS.ProcessEnv): SyncKey => {
  const passed = SyncKeySchema.safeParse(environment[syncKeyVariable]).data;
  Reflect.deleteProperty(environment, syncKeyVariable);
  return passed ?? createSyncKey();
};

/** 渡された副プロトコルの名前が、この合言葉のものか。かかる時間から合言葉を推測されないように比べる。 */
export const isSyncKey = (subprotocol: string | undefined, key: SyncKey): boolean => {
  const expected = Buffer.from(toSyncSubprotocol(key));
  const received = Buffer.from(subprotocol ?? "");
  return received.length === expected.length && timingSafeEqual(received, expected);
};
