/**
 * 順に待つ処理は shared/in-order.ts だけがループの中で待つ。
 * ほかで no-await-in-loop を抑制すると、待ちの書き方がまたばらける。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const roots = ["src", "server", "shared", "scripts", ".claude/skills", ".agents/skills"];
const skipDirectories = new Set(["node_modules", "dist", "dist-cli", "dist-embed"]);
const allowedFiles = new Set([
  "shared/in-order.ts",
  "scripts/check-await-in-loop.test.ts",
  "scripts/check-eslint-disable.test.ts",
]);
const suppression = /oxlint-disable(?:-next-line|-line)?\s+[^\n]*no-await-in-loop/u;

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return skipDirectories.has(entry.name) ? [] : files(filename);
    }
    return filename.endsWith(".ts") || filename.endsWith(".tsx") ? [filename] : [];
  });

export const awaitInLoopViolations = (root: string): string[] =>
  roots.flatMap((relativeRoot) => {
    const directory = path.join(root, relativeRoot);
    let filenames: string[] = [];
    try {
      filenames = files(directory);
    } catch {
      return [];
    }
    return filenames.flatMap((filename) => {
      const relative = path.relative(root, filename).split(path.sep).join("/");
      if (allowedFiles.has(relative)) return [];
      return readFileSync(filename, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          suppression.test(line)
            ? [
                `${relative}:${index + 1}: no-await-in-loop を抑制しています。shared/in-order.ts の順に待つ関数を使ってください。`,
              ]
            : [],
        );
    });
  });

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = awaitInLoopViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
