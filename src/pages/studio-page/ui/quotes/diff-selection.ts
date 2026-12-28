import { DiffLinesTargetSchema } from "#shared/comment-line-schemas.ts";
import { parseJson } from "#shared/values.ts";
import type { DiffLinesTarget } from "#shared/diff-lines.ts";
import type { ShownSelection } from "../../../../shared/ui/comment-ports";

/** 差分で文字を選んでいる行と、画面での位置。 */
export function readDiffSelection(
  files: HTMLElement,
): (ShownSelection & { readonly on: DiffLinesTarget }) | undefined {
  const range = readRange();
  if (range === undefined) return undefined;
  const rows = findSelectedRows(files, range);
  const on = toLinesTarget(rows);
  const last = rows.at(-1)?.getBoundingClientRect();
  if (on === undefined || last === undefined) return undefined;
  const box = [...range.getClientRects()].at(-1);
  return {
    bottom: last.bottom,
    isCommentedBy: (commented) =>
      JSON.stringify(DiffLinesTargetSchema.safeParse(commented).data) === JSON.stringify(on),
    on,
    top: last.top,
    x: box?.right ?? last.left,
  };
}

function readRange(): Range | undefined {
  const selection = document.getSelection();
  return selection === null || selection.isCollapsed ? undefined : selection.getRangeAt(0);
}

/** 選んだ所にかかる、行番号のある行。いくつものファイルにまたがるときは、はじめのファイルだけ。 */
function findSelectedRows(files: HTMLElement, range: Range): readonly HTMLElement[] {
  if (!range.intersectsNode(files)) return [];
  const rows = [...files.querySelectorAll<HTMLElement>(".diff-row[data-place]")].filter((row) =>
    isSelected(row, range),
  );
  const file = rows.at(0)?.closest(".diff-file");
  return rows.filter((row) => row.closest(".diff-file") === file);
}

/** 行の頭や終わりに触れているだけの行は、選んだとみなさない。 */
function isSelected(row: HTMLElement, range: Range): boolean {
  const text = row.querySelector(".diff-row-text");
  if (text === null || !range.intersectsNode(text)) return false;
  const inside = document.createRange();
  inside.selectNodeContents(text);
  // 空の行は、間にあれば選んだとみなす。
  if (inside.toString() === "") return range.comparePoint(text, 0) === 0;
  return (
    range.compareBoundaryPoints(Range.END_TO_START, inside) < 0 &&
    range.compareBoundaryPoints(Range.START_TO_END, inside) > 0
  );
}

/** 行に書いてある場所をつなぐ。 */
function toLinesTarget(rows: readonly HTMLElement[]): DiffLinesTarget | undefined {
  const places = [rows.at(0), rows.at(-1)].map(
    (row) => DiffLinesTargetSchema.safeParse(parseJson(row?.dataset.place)).data,
  );
  const [start, end] = places;
  if (start === undefined || end === undefined || rows.length === 1) return start;
  return DiffLinesTargetSchema.parse({
    ...start,
    endLine: end.line,
    ...(end.side === start.side ? {} : { endSide: end.side }),
  });
}
