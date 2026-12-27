import { globSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

const root = path.join(import.meta.dirname, "..");

/** licenses/ のファイルの見出し（`## 名前 - 版`）から、名前と版を読む。 */
const readHeadings = (fileName: string): string[] =>
  [
    ...readFileSync(path.join(root, "licenses", fileName), "utf-8").matchAll(
      /^## (?<name>\S+) - (?<version>\d\S*)/gmu,
    ),
  ].map(({ groups }) => `${groups?.name}@${groups?.version}`);

/** Mermaid のパーサーが自分の JS に取り込んだパッケージ。取り込んだ元のパスが、コメントに残っている。 */
const readPrebundled = (): string[] => {
  const mermaid = realpathSync(path.join(root, "node_modules/mermaid"));
  const chunks = path.join(mermaid, "../@mermaid-js/parser/dist/chunks/mermaid-parser.core");
  const found = globSync("*.mjs", { cwd: chunks }).flatMap((file) =>
    [
      ...readFileSync(path.join(chunks, file), "utf-8").matchAll(
        /node_modules\/\.pnpm\/(?<name>@?[^@/\s]+)@(?<version>[^/_\s]+)/gu,
      ),
    ].map(({ groups }) => `${groups?.name.replace("+", "/")}@${groups?.version}`),
  );
  return [...new Set(found)];
};

describe("同梱するライセンス", () => {
  it("Mermaid のパーサーが取り込んだものが、同じ版で mermaid-prebundled.md にある", () => {
    // lodash-es は、Mermaid が直に使う分がビルドの license の一覧に出る。
    const prebundled = readPrebundled().filter((name) => !name.startsWith("lodash-es@"));
    // path-browserify は、vscode-uri の配布物の中に取り込まれていて、パスに出ない。
    const headings = readHeadings("mermaid-prebundled.md").filter(
      (name) => !name.startsWith("path-browserify@"),
    );

    expect(prebundled).not.toHaveLength(0);
    expect(headings.toSorted()).toStrictEqual(prebundled.toSorted());
  });

  it("missing-from-packages.md の版が、使っている版と同じ", () => {
    const lockedLines = readFileSync(path.join(root, "pnpm-lock.yaml"), "utf-8").split("\n");
    const locked = new Set(lockedLines.map((line) => line.trim().replaceAll(/['":]/gu, "")));
    const headings = readHeadings("missing-from-packages.md");

    expect(headings).not.toHaveLength(0);
    expect(headings.filter((name) => !locked.has(name))).toStrictEqual([]);
  });
});
