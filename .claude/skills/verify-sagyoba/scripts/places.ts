/** ビルドしたものと、1回の確認で使うフォルダの場所。 */
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const repository = path.join(import.meta.dirname, "../../../..");
export const cliPath = path.join(repository, "dist-cli/cli.js");
export const builtFiles = [path.join(repository, "dist/index.html"), cliPath];
const sources = [
  "index.html",
  "package.json",
  "pnpm-lock.yaml",
  "postcss.config.cjs",
  "public",
  "server/src",
  "shared",
  "src",
  "vite.cli.config.ts",
  "vite.config.ts",
];

export const toPlaces = (root: string) => ({
  bin: path.join(root, "bin"),
  config: path.join(root, "config"),
  diagrams: path.join(root, "diagrams"),
  evidence: path.join(root, "evidence"),
  profile: path.join(root, "browser"),
  project: path.join(root, "project"),
  record: path.join(root, "run.json"),
  root,
});

export const toEnvironment = ({ bin, config }: Places) => ({
  ...process.env,
  LC_ALL: "ja_JP.UTF-8",
  PATH: `${bin}${path.delimiter}${process.env.PATH ?? ""}`,
  SAGYOBA_CONFIG_DIR: config,
});

export type Places = ReturnType<typeof toPlaces>;

function readNewest(place: string): number {
  const stats = statSync(place);
  return stats.isDirectory()
    ? Math.max(0, ...readdirSync(place).map((name) => readNewest(path.join(place, name))))
    : stats.mtimeMs;
}

export const isBuildFresh = () =>
  builtFiles.every((file) => existsSync(file)) &&
  Math.max(...sources.map((name) => readNewest(path.join(repository, name)))) <=
    Math.min(...builtFiles.map((file) => statSync(file).mtimeMs));
