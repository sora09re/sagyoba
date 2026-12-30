import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { AppVersionSchema } from "#shared/values.ts";
import { toConfigPath } from "../../../adapters/config-path.ts";
import { FilePathSchema } from "../../../shared/values.ts";
import type { Releases } from "../application/ports.ts";

const LatestSchema = z.object({ version: AppVersionSchema }).readonly();

const checkTimeout = 10_000;

const installTimeout = 5 * 60_000;

/** npx で起動したときは、その npm を使う。ほかのもので起動したときは、PATH の npm を使う。 */
const toNpm = (npmCli = ""): readonly [string, ...string[]] =>
  path.basename(npmCli) === "npm-cli.js" ? [process.execPath, npmCli] : ["npm"];

/** npm から新しい版を探して入れる。会社などで別の registry を使っていれば、npm と同じところを見る。 */
export const createNpmReleases = (): Releases => ({
  findLatest: async () => {
    const registry = process.env.npm_config_registry ?? "https://registry.npmjs.org/";
    const url = new URL("sagyoba/latest", registry.replace(/\/*$/u, "/"));
    const response = await fetch(url, { signal: AbortSignal.timeout(checkTimeout) });
    return LatestSchema.parse(await response.json()).version;
  },
  install: async (version) => {
    const directory = toConfigPath(path.join("versions", version));
    await mkdir(directory, { mode: 0o700, recursive: true });
    // ないと、npm が上のフォルダの package.json を探して、そこに入れる。
    await writeFile(path.join(directory, "package.json"), '{ "private": true }\n');
    const [command, ...first] = toNpm(process.env.npm_execpath);
    const npm = spawn(
      command,
      [
        ...first,
        "install",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "--no-update-notifier",
        `sagyoba@${version}`,
      ],
      // 失敗の理由は、npm が端末に出す。
      { cwd: directory, stdio: ["ignore", "ignore", "inherit"], timeout: installTimeout },
    );
    await once(npm, "exit");
    if (npm.exitCode !== 0) {
      throw new Error(`npm could not install sagyoba@${version}.`);
    }
    const cliPath = path.join(directory, "node_modules", "sagyoba", "dist-cli", "cli.js");
    await access(cliPath);
    return FilePathSchema.parse(cliPath);
  },
});
