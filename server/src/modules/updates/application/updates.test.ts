import { describe, expect, it } from "vite-plus/test";
import { AppVersionSchema } from "#shared/values.ts";
import type { AppVersion } from "#shared/values.ts";
import { createUpdates } from "./updates.ts";

interface World {
  readonly canInstall?: boolean;
  readonly current?: string;
  readonly download?: () => Promise<void>;
  readonly findLatest?: () => Promise<AppVersion>;
}

const toVersion = (text: string) => AppVersionSchema.parse(text);

const settled = async () => {
  await Promise.resolve();
};

const broken = async () => await Promise.reject(new Error("npm が動きません"));

/** npm の代わりに、入れた版と、起動し直した版を覚える。 */
const createWorld = ({
  canInstall = true,
  current = "0.1.9",
  download = settled,
  findLatest = async () => await Promise.resolve(toVersion("0.1.10")),
}: World) => {
  const downloaded: AppVersion[] = [];
  const errors: unknown[] = [];
  const restarted: AppVersion[] = [];
  const { change } = createUpdates({
    app: { canInstall, version: toVersion(current) },
    npm: {
      download: async (version) => {
        await download();
        downloaded.push(version);
      },
      findLatest,
    },
    onError: (error) => {
      errors.push(error);
    },
    restart: async (version) => {
      restarted.push(version);
      await settled();
    },
  });
  return { change, downloaded, errors, restarted };
};

describe("updates", () => {
  it.each([
    { current: "0.1.9", status: { kind: "available", version: "0.1.10" } },
    { current: "0.1.10", status: { kind: "latest" } },
    { current: "0.1.11", status: { kind: "latest" } },
    { current: "0.2.0", status: { kind: "latest" } },
  ])("compares 0.1.10 on npm with $current as numbers", async ({ current, status }) => {
    const { change, restarted } = createWorld({ current });
    await expect(change({ action: "check" })).resolves.toStrictEqual(status);
    expect(restarted).toStrictEqual([]);
  });

  it("tells that it could not check", async () => {
    const { change, errors } = createWorld({ findLatest: broken });
    await expect(change({ action: "check" })).resolves.toStrictEqual({ kind: "check-failed" });
    expect(errors).toHaveLength(1);
  });

  it("restarts with the version it finds itself, after the download", async () => {
    const { change, downloaded, restarted } = createWorld({});
    await expect(change({ action: "install" })).resolves.toBeUndefined();
    expect(downloaded).toStrictEqual(["0.1.10"]);
    expect(restarted).toStrictEqual(["0.1.10"]);
  });

  it("does not restart when the download fails, and can try again", async () => {
    let isBroken = true;
    const { change, errors, restarted } = createWorld({
      download: async () => {
        await (isBroken ? broken() : settled());
      },
    });
    await expect(change({ action: "install" })).resolves.toStrictEqual({ kind: "install-failed" });
    expect(errors).toHaveLength(1);
    expect(restarted).toStrictEqual([]);
    isBroken = false;
    await change({ action: "install" });
    expect(restarted).toStrictEqual(["0.1.10"]);
  });

  it("restarts once when two pages ask at the same time", async () => {
    const { change, downloaded, restarted } = createWorld({});
    await Promise.all([change({ action: "install" }), change({ action: "install" })]);
    expect(downloaded).toStrictEqual(["0.1.10"]);
    expect(restarted).toStrictEqual(["0.1.10"]);
  });

  it("does not download when it was not started with npx", async () => {
    const { change, downloaded, restarted } = createWorld({ canInstall: false });
    await expect(change({ action: "install" })).resolves.toStrictEqual({ kind: "install-failed" });
    expect(downloaded).toStrictEqual([]);
    expect(restarted).toStrictEqual([]);
  });
});
