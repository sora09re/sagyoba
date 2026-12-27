import { spawn } from "node:child_process";
import { showInvisible } from "#shared/show-invisible.ts";
import type { AppVersion, SyncKey } from "#shared/values.ts";
import { syncKeyVariable } from "../adapters/sync-key.ts";
import { toSagyobaCommand } from "../modules/updates/infrastructure/npm-package.ts";

interface NewVersionOptions {
  readonly directory: string;
  /** 開いている画面が、そのままつなぎ直せるようにする。 */
  readonly key: SyncKey;
  readonly port: number;
}

/** 新しい版を、同じ端末で動かす。このプロセスは端末を渡さないためだけに残り、新しい版と一緒に終わる。 */
export const runNewVersion = (
  version: AppVersion,
  { directory, key, port }: NewVersionOptions,
): void => {
  const { args, command } = toSagyobaCommand(
    version,
    "--port",
    String(port),
    "--no-open",
    // この後ろは、「-」で始まる名前のフォルダでも、オプションとして読まれない。
    "--",
    directory,
  );
  const child = spawn(command, args, {
    env: { ...process.env, [syncKeyVariable]: key },
    stdio: "inherit",
  });
  process.on("SIGINT", () => {
    // Ctrl+C は、端末が新しい版にも送る。それが終わるのを待つ。
  });
  process.on("SIGTERM", () => {
    child.kill("SIGTERM");
  });
  child.on("error", (error) => {
    console.error(showInvisible(String(error)));
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    // Ctrl+C で止めたときは、npm が終了コードを返さない。
    process.exitCode = code ?? (signal === "SIGINT" ? 0 : 1);
  });
};
