import { useEffect, useRef, useState, type FocusEvent, type RefObject } from "react";
import type { NextCell } from "./cell-input";

/** 画面のセルの場所。row はファイルでの行の番号。 */
export type FocusedCell = { readonly column: number; readonly row: number };

/** セルの間を、矢印キーや入力の後に移る。Tab キーで表に入ると、最後にいたセルに戻る。 */
export function useCellFocus(gridRef: RefObject<HTMLElement | null>) {
  const [last, setLast] = useState<FocusedCell>();
  /** フォーカスのあったセル。1列目の値が変わると行は作り直されるので、描き直した後に戻す。 */
  const heldRef = useRef<FocusedCell>(undefined);

  useEffect(() => {
    if (heldRef.current !== undefined && document.activeElement === document.body)
      findCell(gridRef.current, heldRef.current)?.focus();
  });

  return {
    /** target のセルから、その向きの隣へ移る。端なら、そのまま。 */
    move: (from: FocusedCell, to: NextCell | "up") => {
      const grid = gridRef.current;
      const next = findNext(grid, from, to) ?? findCell(grid, from);
      next?.focus();
      next?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
    onBlur: ({ target }: FocusEvent) => {
      // 消えたセルからではなく、人がほかの所を押して外れたときだけ、戻さない。
      if (target.isConnected) heldRef.current = undefined;
    },
    onFocus: ({ target }: FocusEvent) => {
      const cell = readCell(target);
      heldRef.current = cell;
      if (cell !== undefined) setLast(cell);
    },
    tabCell: last,
  };
}

/** その要素を含むセル。見出しなど、セルの外なら undefined。 */
export function readCell(target: EventTarget): FocusedCell | undefined {
  const cell = target instanceof Element ? target.closest<HTMLElement>(".table-cell") : undefined;
  return cell === undefined || cell === null
    ? undefined
    : { column: Number(cell.dataset.cellColumn), row: Number(cell.dataset.cellRow) };
}

function findCell(grid: HTMLElement | null, { column, row }: FocusedCell): HTMLElement | undefined {
  const selector = `[data-cell-row="${row}"][data-cell-column="${column}"]`;
  return grid?.querySelector<HTMLElement>(selector) ?? undefined;
}

const columnSteps = { down: 0, left: -1, right: 1, up: 0 } as const;

/** 上下は、並べ替えや絞り込みをした後の、画面での隣。動かないときと、端では undefined。 */
function findNext(
  grid: HTMLElement | null,
  from: FocusedCell,
  to: NextCell | "up",
): HTMLElement | undefined {
  if (to === "stay") return undefined;
  const column = from.column + columnSteps[to];
  if (column !== from.column) return findCell(grid, { ...from, column });
  const row = findSibling(findCell(grid, from)?.closest(".table-row") ?? undefined, to);
  return row?.querySelector<HTMLElement>(`[data-cell-column="${column}"]`) ?? undefined;
}

function findSibling(row: Element | undefined, to: NextCell | "up"): Element | undefined {
  return (to === "up" ? row?.previousElementSibling : row?.nextElementSibling) ?? undefined;
}
