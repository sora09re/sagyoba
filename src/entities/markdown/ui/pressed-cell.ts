import type { CellPlace } from "./edited-cell";

/** 押したセル。リンクを押したときと、文を選んだときは、書き始めない。 */
export function findPressedCell(event: MouseEvent): CellPlace | undefined {
  const { target } = event;
  const pressed =
    target instanceof Element ? target.closest("a, button, textarea, th, td") : undefined;
  const row = pressed?.closest("tr") ?? undefined;
  const isSelecting = window.getSelection()?.isCollapsed === false;
  if (isSelecting || row === undefined || !(pressed instanceof HTMLTableCellElement)) {
    return undefined;
  }
  const offset = readPressedOffset(event, pressed);
  return { column: pressed.cellIndex, offset, row: row.rowIndex };
}

/** 記号のないセルなら、押した文字の所から書ける。 */
function readPressedOffset({ clientX, clientY }: MouseEvent, cell: Element): number | undefined {
  // 古い Safari にはない。
  if (!("caretPositionFromPoint" in document)) return undefined;
  const caret = document.caretPositionFromPoint(clientX, clientY);
  const isPlain = cell.childNodes.length === 1 && cell.firstChild instanceof Text;
  return isPlain && caret?.offsetNode === cell.firstChild ? caret.offset : undefined;
}
