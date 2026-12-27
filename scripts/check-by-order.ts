/**
 * 並び順の比較は `byOrder` だけが行う。
 * `left.order - right.order` を各所に書くと、比較の仕方が分かれる。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const allowedFile = "src/entities/flowchart/model/ordered-items.ts";
const inlineOrderCompare = /\.order\s*-\s*[\w.]+\.order/u;

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return files(filename);
    }
    return filename.endsWith(".ts") || filename.endsWith(".tsx") ? [filename] : [];
  });

export const byOrderViolations = (root: string): string[] =>
  files(path.join(root, "src")).flatMap((filename) => {
    const relative = path.relative(root, filename).split(path.sep).join("/");
    if (relative === allowedFile) {
      return [];
    }
    return readFileSync(filename, "utf8")
      .split("\n")
      .flatMap((line, index) =>
        inlineOrderCompare.test(line)
          ? [`${relative}:${index + 1}: order の直接比較があります。byOrder を使ってください。`]
          : [],
      );
  });

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = byOrderViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
