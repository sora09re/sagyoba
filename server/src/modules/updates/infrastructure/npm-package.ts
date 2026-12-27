import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { text as readAll } from "node:stream/consumers";
import { AppVersionSchema } from "#shared/values.ts";
import type { AppVersion } from "#shared/values.ts";
import type { NpmPackage } from "../application/ports.ts";

const packageName = "sagyoba";
const findTimeout = 60_000;
const downloadTimeout = 5 * 60_000;

interface NpmCommand {
  readonly args: readonly string[];
  readonly command: string;
}

/** npx は、自分の npm の場所を渡してくる。AI が cli.js を直に起動したときは渡されないので、PATH の npm を使う。 */
const toNpmCommand = (...args: readonly string[]): NpmCommand => {
  const { npm_execpath: npmPath } = process.env;
  return npmPath !== undefined && path.basename(npmPath) === "npm-cli.js"
    ? { args: [npmPath, ...args], command: process.execPath }
    : { args, command: "npm" };
};

/**
 * npm は sh を通して動かし、sh は止める合図を中へ伝えない。止めたのにサーバーだけが残らないよう、
 * sh を Sagyoba に置き換える（exec）。Windows の cmd.exe には exec がない。
 */
const replaceShell = process.platform === "win32" ? [] : ["exec"];

const toExecWords = (version: AppVersion, args: readonly string[]): readonly string[] => [
  "--yes",
  `--package=${packageName}@${version}`,
  "--",
  ...replaceShell,
  packageName,
  ...args,
];

/** 決まった版の Sagyoba を、npx と同じ置き場所から動かす。 */
export const toSagyobaCommand = (version: AppVersion, ...args: readonly string[]): NpmCommand =>
  toNpmCommand("exec", ...toExecWords(version, args));

/** npx が入れた Sagyoba か。npx は <キャッシュ>/_npx/<ハッシュ>/node_modules に入れる。 */
export const isRunByNpx = (cliPath: string): boolean => cliPath.split(path.sep).includes("_npx");

/** 終わるまで待ち、出力を返す。失敗したら、npm が出した理由を付けて例外にする。 */
const run = async (
  { args, command }: NpmCommand,
  limits: { readonly signal: AbortSignal; readonly timeout: number },
): Promise<string> => {
  const child = spawn(command, args, { ...limits, stdio: ["ignore", "pipe", "pipe"] });
  const [output, reason] = await Promise.all([
    readAll(child.stdout),
    readAll(child.stderr),
    once(child, "close"),
  ]);
  if (child.exitCode !== 0) {
    throw new Error(`npm (${String(child.exitCode ?? child.signalCode)})\n${reason}`);
  }
  return output;
};

/** signal で、途中の npm も止める。 */
export const createNpmPackage = (signal: AbortSignal): NpmPackage => ({
  download: async (version) => {
    const command = toNpmCommand("exec", "--prefer-online", ...toExecWords(version, ["--help"]));
    await run(command, { signal, timeout: downloadTimeout });
  },
  findLatest: async () => {
    const command = toNpmCommand("view", packageName, "version", "--prefer-online");
    const output = await run(command, { signal, timeout: findTimeout });
    return AppVersionSchema.parse(output.trim());
  },
});
