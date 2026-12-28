/**
 * Oxlint で検査するファイルに ESLint 向けの抑制コメントが残っていないかを見る。
 * このリポジトリの本体の検査は Oxlint なので、ESLint 向けの抑制は効かず、コピーされやすい。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const roots = ["src", "server", "shared", "scripts"];
const extensions = new Set([".ts", ".tsx", ".js", ".cjs", ".mjs"]);
const skipDirectories = new Set(["node_modules", "dist", "dist-cli", "dist-embed"]);
const eslintDisableComment = /(?:\/\/|\/\*)\s*eslint-disable\b/u;

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return skipDirectories.has(entry.name) ? [] : files(filename);
    }
    return extensions.has(path.extname(entry.name)) ? [filename] : [];
  });

export const eslintDisableViolations = (root: string): string[] =>
  roots
    .flatMap((relative) => {
      const directory = path.join(root, relative);
      try {
        return files(directory);
      } catch {
        return [];
      }
    })
    .flatMap((filename) =>
      readFileSync(filename, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          eslintDisableComment.test(line)
            ? [
                `${path.relative(root, filename)}:${index + 1}: ESLint 向けの抑制コメントがあります。Oxlint の抑制は oxlint-disable を使ってください。`,
              ]
            : [],
        ),
    );

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = eslintDisableViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
