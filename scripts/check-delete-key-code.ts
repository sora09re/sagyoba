/**
 * React Flow の削除キー無効化は `canvasViewProps` だけが持つ。
 * 各キャンバスが `deleteKeyCode={null}` を書くと、抑制コメントごとコピーされる。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const allowedFile = "src/pages/studio-page/ui/diagram-canvas/canvas-view-props.ts";
const localDeleteKey = /deleteKeyCode\s*=\s*\{\s*null\s*\}/u;

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return files(filename);
    }
    return filename.endsWith(".ts") || filename.endsWith(".tsx") ? [filename] : [];
  });

export const deleteKeyCodeViolations = (root: string): string[] =>
  files(path.join(root, "src")).flatMap((filename) => {
    const relative = path.relative(root, filename).split(path.sep).join("/");
    if (relative === allowedFile) {
      return [];
    }
    return readFileSync(filename, "utf8")
      .split("\n")
      .flatMap((line, index) =>
        localDeleteKey.test(line)
          ? [
              `${relative}:${index + 1}: deleteKeyCode={null} があります。canvasViewProps.deleteKeyCode を使ってください。`,
            ]
          : [],
      );
  });

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = deleteKeyCodeViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
