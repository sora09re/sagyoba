/** 表の1行の中のセル。位置は、行の先頭から数える。 */
export type RowCell = {
  /** 区切りの | のあいだ。前後の空白も含む。 */
  readonly end: number;
  readonly start: number;
  /** 空白を除いた中身。空のセルでは、from と to が同じ。 */
  readonly from: number;
  readonly to: number;
};

/** 行を、区切りの | で分ける。行の両端の | は、あってもなくてもよい。「\|」は文字として読む。 */
export function readRowCells(row: string): readonly RowCell[] {
  const last = row.trimEnd().length;
  const first = row.length - row.trimStart().length;
  const cells: RowCell[] = [];
  let start = row[first] === "|" ? first + 1 : first;
  for (let index = start; index < last; index += 1) {
    if (row[index] === "\\" && row[index + 1] === "|") index += 1;
    else if (row[index] === "|") {
      cells.push(toCell(row, start, index));
      start = index + 1;
    }
  }
  if (start < last || cells.length === 0) cells.push(toCell(row, start, last));
  return cells;
}

function toCell(row: string, start: number, end: number): RowCell {
  const inside = row.slice(start, end);
  const text = inside.trim();
  // 空のセルは、| の後ろに空白を1つ残した所に書く。
  const from = text === "" ? start + Math.min(1, inside.length) : start + inside.indexOf(text);
  return { end, from, start, to: from + text.length };
}

/** セルに書いた文を、ファイルに書く形にする。表の1行に収まるよう、改行は空白にする。 */
export function toCellSource(text: string): string {
  return escapePipes(text.replaceAll(/\s*\n\s*/gu, " ").trim());
}

export function readCellText(source: string): string {
  return source.replaceAll(String.raw`\|`, "|");
}

export function escapePipes(text: string): string {
  return text.replaceAll(/\\?\|/gu, String.raw`\|`);
}

/** 中身を書き換えた、セルの区切りのあいだの文。行の端に | がなければ、空にしてもセルが消えないよう足す。 */
export function fillCell(row: string, { end, start }: RowCell, source: string) {
  const hasOpening = row.slice(0, start).endsWith("|");
  const before = hasOpening ? " " : "| ";
  const after = row[end] === "|" ? " " : " |";
  return { insert: before + source + after, offset: before.length };
}

/** 見出しより短い行に、足りないセルを足すための文。 */
export function toMissingCells(row: string, count: number): string {
  const missing = count - readRowCells(row).length;
  if (missing <= 0) return "";
  return `${row.trimEnd().endsWith("|") ? "" : " |"}${"  |".repeat(missing)}`;
}
