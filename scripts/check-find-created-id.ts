/**
 * 追加した要素の ID は `findCreatedId` だけが探す。
 * キャンバスごとに同じ関数を書くと、片方だけ直し忘れる。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const allowedFile = "src/pages/studio-page/ui/diagram-canvas/created-id.ts";
const localHelper = /(?:function|const|let|var)\s+findCreatedId\b/u;

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return files(filename);
    }
    return filename.endsWith(".ts") || filename.endsWith(".tsx") ? [filename] : [];
  });

export const findCreatedIdViolations = (root: string): string[] =>
  files(path.join(root, "src")).flatMap((filename) => {
    const relative = path.relative(root, filename).split(path.sep).join("/");
    if (relative === allowedFile) {
      return [];
    }
    return readFileSync(filename, "utf8")
      .split("\n")
      .flatMap((line, index) =>
        localHelper.test(line)
          ? [
              `${relative}:${index + 1}: 手元の findCreatedId があります。ui/diagram-canvas/created-id.ts を使ってください。`,
            ]
          : [],
      );
  });

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = findCreatedIdViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
