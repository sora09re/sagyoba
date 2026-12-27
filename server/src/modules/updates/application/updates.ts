import type { AppInfo, UpdateRequest, UpdateStatus } from "#shared/app-updates.ts";
import { isNewer } from "../domain/is-newer.ts";
import type { NpmPackage, Restart } from "./ports.ts";

interface UpdatesOptions {
  readonly app: AppInfo;
  readonly npm: NpmPackage;
  readonly onError: (error: unknown) => void;
  /** 開発サーバーは、起動し直せない。 */
  readonly restart: Restart | undefined;
}

/** 新しい版があるか確かめ、頼まれたら、その版で起動し直す。 */
export const createUpdates = ({ app, npm, onError, restart }: UpdatesOptions) => {
  let installing: Promise<UpdateStatus | undefined> | undefined;

  const compare = async (): Promise<UpdateStatus> => {
    const version = await npm.findLatest();
    return isNewer(version, app.version) ? { kind: "available", version } : { kind: "latest" };
  };

  const check = async (): Promise<UpdateStatus> => {
    try {
      return await compare();
    } catch (error) {
      onError(error);
      return { kind: "check-failed" };
    }
  };

  const install = async (): Promise<UpdateStatus | undefined> => {
    try {
      if (!app.canInstall || restart === undefined) {
        throw new Error("Only Sagyoba started with npx can update itself.");
      }
      const status = await compare();
      if (status.kind !== "available") {
        return status;
      }
      await npm.download(status.version);
      await restart(status.version);
      return undefined;
    } catch (error) {
      onError(error);
      return { kind: "install-failed" };
    }
  };

  return {
    /** 起動し直すときは、つながりが切れるので、何も返さない。 */
    change: async ({ action }: UpdateRequest): Promise<UpdateStatus | undefined> => {
      if (action === "check") {
        return await check();
      }
      // 2つの画面で同時に押しても、1回だけ起動し直す。
      installing ??= install();
      try {
        return await installing;
      } finally {
        installing = undefined;
      }
    },
  };
};

export type Updates = ReturnType<typeof createUpdates>;
