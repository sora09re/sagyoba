import { describe, expect, it, vi } from "vite-plus/test";
import { AppVersionSchema } from "#shared/values.ts";
import { createUpdates } from "../../src/modules/updates/public.ts";
import type { Releases } from "../../src/modules/updates/public.ts";
import { FilePathSchema, InstantSchema } from "../../src/shared/values.ts";

const current = AppVersionSchema.parse("0.1.9");

const next = AppVersionSchema.parse("0.1.10");

const cliPath = FilePathSchema.parse("/versions/cli.js");

const setUp = (releases: Partial<Releases> = {}, isBusy = vi.fn<() => Promise<boolean>>()) => {
  const restart = vi.fn<() => Promise<void>>().mockResolvedValue();
  const install = vi.fn<Releases["install"]>().mockResolvedValue(cliPath);
  const onError = vi.fn<(error: unknown) => void>();
  const updates = createUpdates({
    clock: {
      now: () => InstantSchema.parse(0),
      repeat: () => () => {
        // 時刻は進めない。
      },
      sleep: async () => {
        await Promise.resolve();
      },
    },
    current,
    failed: undefined,
    isBusy,
    onError,
    releases: {
      findLatest: vi.fn<Releases["findLatest"]>().mockResolvedValue(next),
      install,
      ...releases,
    },
    restart,
  });
  return { install, onError, restart, updates };
};

describe(createUpdates, () => {
  it("restarts once, after the AI finishes", async () => {
    const isBusy = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);
    const { install, restart, updates } = setUp({}, isBusy);
    updates.start();
    expect(updates.read()).toBeUndefined();
    updates.watch();
    await vi.waitFor(() => {
      expect(updates.read()).toStrictEqual({ state: "available", version: next });
    });
    updates.start();
    updates.start();
    await vi.waitFor(() => {
      expect(restart).toHaveBeenCalledExactlyOnceWith(next, cliPath);
    });
    expect(install).toHaveBeenCalledOnce();
    expect(isBusy).toHaveBeenCalledTimes(2);
  });

  it("stays quiet when there is nothing newer", async () => {
    const findLatest = vi.fn<Releases["findLatest"]>().mockResolvedValue(current);
    const { updates } = setUp({ findLatest });
    updates.watch();
    await vi.waitFor(() => {
      expect(findLatest).toHaveBeenCalledOnce();
    });
    expect(updates.read()).toBeUndefined();
  });

  it("looks again when the person asks, and says how it went", async () => {
    const findLatest = vi
      .fn<Releases["findLatest"]>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(current)
      .mockResolvedValue(next);
    const { onError, updates } = setUp({ findLatest });
    const checkAgain = async (state: string, count: number) => {
      updates.check();
      updates.check();
      expect(updates.readCheck()).toStrictEqual({ count, current, state: "checking" });
      await vi.waitFor(() => {
        expect(updates.readCheck()).toStrictEqual({ count, current, state });
      });
    };
    expect(updates.readCheck()).toStrictEqual({ count: 0, current, state: "idle" });
    await checkAgain("failed", 1);
    await checkAgain("checked", 2);
    expect(updates.read()).toBeUndefined();
    await checkAgain("checked", 3);
    expect(updates.read()).toStrictEqual({ state: "available", version: next });
    expect(findLatest).toHaveBeenCalledTimes(3);
    expect(onError).not.toHaveBeenCalled();
  });

  it("keeps running and lets the person retry when the install fails", async () => {
    const install = vi.fn<Releases["install"]>().mockRejectedValue(new Error("offline"));
    const { onError, restart, updates } = setUp({ install });
    updates.watch();
    await vi.waitFor(() => {
      expect(updates.read()?.state).toBe("available");
    });
    updates.start();
    await vi.waitFor(() => {
      expect(updates.read()).toStrictEqual({ state: "failed", version: next });
    });
    expect(onError).toHaveBeenCalledOnce();
    expect(restart).not.toHaveBeenCalled();
    updates.start();
    expect(updates.read()?.state).toBe("installing");
  });
});
