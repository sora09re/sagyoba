/**
 * 図のキャンバスは、キー操作を section の onKeyDown に置かない。
 * 置くと jsx-a11y が止まり、抑制コメントがキャンバスごとにコピーされる。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const suppression = /jsx-a11y\/no-noninteractive-element-interactions/u;
const sectionOpenTag = /<section\b[\s\S]*?>/u;

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return files(filename);
    }
    return filename.endsWith(".ts") || filename.endsWith(".tsx") ? [filename] : [];
  });

export const canvasKeyDownViolations = (root: string): string[] =>
  files(path.join(root, "src")).flatMap((filename) => {
    const relative = path.relative(root, filename).split(path.sep).join("/");
    const text = readFileSync(filename, "utf8");
    const suppressionHits = text
      .split("\n")
      .flatMap((line, index) =>
        suppression.test(line)
          ? [
              `${relative}:${index + 1}: キャンバスのキー操作で a11y の抑制を使っています。useCanvasKeyDown でキーを受け取り、section に onKeyDown を置かないでください。`,
            ]
          : [],
      );
    if (!relative.includes("canvas")) {
      return suppressionHits;
    }
    const opening = text.match(sectionOpenTag)?.[0];
    return opening !== undefined && /\bonKeyDown\s*=/u.test(opening)
      ? suppressionHits.concat(
          `${relative}: section に onKeyDown があります。useCanvasKeyDown を使ってください。`,
        )
      : suppressionHits;
  });

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = canvasKeyDownViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
