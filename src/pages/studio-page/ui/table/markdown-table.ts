import type { Table } from "../../../../entities/flowchart";

/** 表を Markdown の表にする。1行目は列の名前。 */
export function toMarkdownTable({ columns, rows }: Table): string {
  return [
    toLine(columns.map(({ name }) => toMarkdownCell(name))),
    toLine(columns.map(() => "---")),
    ...rows.map(({ cells }) => toLine(cells.map((cell) => toMarkdownCell(cell)))),
  ].join("\n");
}

function toLine(cells: readonly string[]): string {
  return `| ${cells.join(" | ")} |`;
}

/**
 * セルの区切りと読み違える `|` は `\|` に、改行は `<br>` にする。
 * リンクなどの Markdown は、写した先でも効くようにそのまま残す。
 */
function toMarkdownCell(text: string): string {
  return text
    .replaceAll(/(?<slashes>\\*)\|/gu, String.raw`$<slashes>$<slashes>\|`)
    .replaceAll("\n", "<br>");
}
