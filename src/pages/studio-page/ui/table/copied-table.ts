import { readCopiedCells } from "../../../../entities/flowchart";

/**
 * 表計算ソフトなどの、表から写したセル。ふつうの文なら undefined。
 * 1つのセルだけなら、文として貼り付ける。
 */
export function readCopiedTable(
  data: Pick<DataTransfer, "getData">,
): readonly (readonly string[])[] | undefined {
  const text = data.getData("text/plain");
  const isTable = text.includes("\t") || /<table[\s>]/iu.test(data.getData("text/html"));
  if (!isTable) return undefined;
  const cells = readCopiedCells(text);
  return cells.length === 1 && cells[0].length === 1 ? undefined : cells;
}
