import { toUniqueTitle } from "../../../shared/lib/unique-title";

const escapes: Readonly<Record<string, string>> = { "\\": "\\", n: "\n", t: "\t" };

/** ファイルに書いたセルを、画面に出す文にする。1行が1件になるよう、改行は `\n`、タブは `\t` と書いてある。 */
export function decodeCell(written: string): string {
  return written.replaceAll(/\\(?<mark>[\\nt])/gu, (_, mark: string) => escapes[mark]);
}

/** 画面の文を、ファイルに書くセルにする。`C:\work` のような、読み違えないバックスラッシュはそのまま書く。 */
export function encodeCell(text: string): string {
  return toUnixText(text)
    .replaceAll(/\\(?=[\\nt\n\t]|$)/gu, "\\\\")
    .replaceAll("\n", String.raw`\n`)
    .replaceAll("\t", String.raw`\t`);
}

/**
 * 行の名前になる、1列目の値。前後の空白は除く。
 * コメントはこの値で付く先を決めるので、同じ値がもうあれば、後ろに番号を付ける。
 */
export function toUniqueCell(text: string, used: readonly string[], current?: string): string {
  return text.trim() === "" ? "" : toUniqueTitle(toUnixText(text), used, current);
}

const copiedCellPattern =
  /(?:"(?<quoted>(?:[^"]|"")*)"(?=[\t\n]|$)|(?<plain>[^\t\n]*))(?<end>[\t\n]|$)/gu;

/**
 * 表計算ソフトから写した文を、行とセルに分ける。
 * 改行や引用符のあるセルは、`"` で囲まれ、中の `"` は2つ重ねてある。
 */
export function readCopiedCells(copied: string): readonly (readonly string[])[] {
  const text = toUnixText(copied).replace(/\n$/u, "");
  const rows: string[][] = [[]];
  for (const { groups = {} } of text.matchAll(copiedCellPattern)) {
    rows.at(-1)?.push(groups.quoted?.replaceAll('""', '"') ?? groups.plain);
    if (groups.end === "") break;
    if (groups.end === "\n") rows.push([]);
  }
  return rows;
}

function toUnixText(text: string): string {
  return text.replaceAll(/\r\n?/gu, "\n");
}
