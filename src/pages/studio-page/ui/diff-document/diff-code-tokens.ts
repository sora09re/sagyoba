import { tokenize } from "@tanstack/highlight";
import type { DiffRow } from "#shared/diff-lines.ts";
import type { CodeToken } from "../../../../shared/ui/code-tokens";

/** 1行に出す文字の数。圧縮したコードのような長い行で、画面が止まらないようにする。 */
export const maxLineLength = 2000;

/** 色を付ける、1つのファイルの文字の数。大きすぎるファイルで、画面が止まらないようにする。 */
const maxColoredLength = 1_000_000;

/** ライブラリが知らない拡張子を、近い言語で読む。 */
const similarLanguages = new Map([
  ["bashrc", "shell"],
  ["cts", "ts"],
  ["fish", "shell"],
  ["htm", "html"],
  ["mdx", "markdown"],
  ["mts", "ts"],
  ["svg", "html"],
  ["zshrc", "shell"],
]);

/** 拡張子ではなく、名前で言語が決まるファイル。 */
const namedFiles = /^(?<name>dockerfile|makefile)(?:\..+)?$/u;

/** ファイルの名前から決めた言語。知らない言語かは、ライブラリが見分ける。 */
export function toCodeLanguage(path: string): string {
  const name = path.replace(/^.*\//u, "").toLowerCase();
  const named = namedFiles.exec(name)?.groups?.name;
  if (named !== undefined) return named;
  if (name.startsWith(".env")) return "env";
  const [, extension = ""] = /\.([^.]+)$/u.exec(name) ?? [];
  return similarLanguages.get(extension) ?? extension;
}

/** 行ごとの、色を付けた文字。色を付けない行は undefined。並びは rows と同じ。 */
export function readDiffTokens(
  path: string,
  rows: readonly DiffRow[],
): readonly (readonly CodeToken[] | undefined)[] {
  const painted = new Map<number, readonly CodeToken[]>();
  const length = rows.reduce((total, { text }) => total + text.length, 0);
  const lang = toCodeLanguage(path);
  const hunks = length > maxColoredLength || lang === "" ? [] : splitHunks(rows);
  // 変更前と変更後を混ぜると、消した行の引用符などが、足した行の色を変えてしまう。
  for (const hunk of hunks) {
    paintSide(painted, lang, toSide(hunk, "added"));
    paintSide(painted, lang, toSide(hunk, "removed"));
  }
  return rows.map((_, index) => painted.get(index));
}

type IndexedRow = { readonly index: number; readonly row: DiffRow };

/** 塊の間の行は差分にないので、塊ごとに読む。 */
function splitHunks(rows: readonly DiffRow[]): readonly (readonly IndexedRow[])[] {
  const hunks: IndexedRow[][] = [];
  for (const [index, row] of rows.entries()) {
    if (row.kind === "heading") hunks.push([]);
    else hunks.at(-1)?.push({ index, row });
  }
  return hunks;
}

/** 変更後（added）か変更前（removed）の行。変わっていない行は、どちらにもある。 */
function toSide(hunk: readonly IndexedRow[], side: "added" | "removed"): readonly IndexedRow[] {
  const lines = hunk.filter(({ row: { kind } }) => kind === side || kind === "context");
  return lines.some(({ row: { kind } }) => kind === side) || side === "added" ? lines : [];
}

/** 続けて読んだ色を、行に分けて入れる。変わっていない行には、先に入れた変更後の色を残す。 */
function paintSide(
  painted: Map<number, readonly CodeToken[]>,
  lang: string,
  lines: readonly IndexedRow[],
): void {
  if (lines.length === 0) return;
  const code = lines.map(({ row: { text } }) => (text.length > maxLineLength ? "" : text));
  const colored = splitLines(tokenize(code.join("\n"), { lang }).tokens);
  for (const [offset, { index, row }] of lines.entries()) {
    if (row.text.length <= maxLineLength && !painted.has(index))
      painted.set(index, colored[offset]);
  }
}

/** 複数行のコメントや文字列は、1つの色が何行も続く。 */
function splitLines(tokens: readonly CodeToken[]): readonly (readonly CodeToken[])[] {
  const lines: CodeToken[][] = [[]];
  for (const { className, value } of tokens) {
    for (const [index, part] of value.split("\n").entries()) {
      if (index > 0) lines.push([]);
      if (part !== "") lines.at(-1)?.push({ className, value: part });
    }
  }
  return lines;
}
