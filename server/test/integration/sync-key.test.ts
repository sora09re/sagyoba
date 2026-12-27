import { describe, expect, it } from "vite-plus/test";
import { SyncKeySchema } from "#shared/values.ts";
import { createSyncKey, takeSyncKey } from "../../src/adapters/sync-key.ts";

describe("sync key", () => {
  it("takes over the key passed on a restart, and removes it from the environment", () => {
    const key = createSyncKey();
    const environment: NodeJS.ProcessEnv = { PATH: "/bin", SAGYOBA_SYNC_KEY: key };
    expect(takeSyncKey(environment)).toBe(key);
    expect(environment).toStrictEqual({ PATH: "/bin" });
  });

  it("makes a new key when none or a bad one was passed", () => {
    const environment: NodeJS.ProcessEnv = { SAGYOBA_SYNC_KEY: "short" };
    const made = [takeSyncKey(environment), takeSyncKey(environment)];
    expect(environment).toStrictEqual({});
    expect(new Set(made).size).toBe(2);
    expect(made.map((key) => SyncKeySchema.safeParse(key).success)).toStrictEqual([true, true]);
  });
});
