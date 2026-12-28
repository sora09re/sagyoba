import { useWindowEvent } from "@mantine/hooks";
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { toDiffLinesTarget, type DiffLinesTarget, type DiffRow } from "#shared/diff-lines.ts";
import type { DiffPath } from "#shared/diff-values.ts";
import type { RowRange } from "../model/diff-line-places";

/** 選んでいる途中の行。anchor から選び始めた。 */
type Selecting = { readonly anchor: number; readonly end: number };

type LineSelectionInput = {
  /** コメントを使えない所では undefined。 */
  readonly onStart: ((on: DiffLinesTarget) => void) | undefined;
  readonly path: DiffPath;
  readonly rows: readonly DiffRow[];
};

/**
 * 行番号で、コメントを付ける行を選ぶ。押すと1行、引くか Shift を押しながら押すと続いた行になる。
 * キーボードでは、上下のキーで動き、Shift を押しながら動くと続いた行を選び、Enter で書き始める。
 */
export function useLineSelection({ onStart, path, rows }: LineSelectionInput) {
  const [selecting, setSelecting] = useState<Selecting>();
  /** 最後に選び始めた行。Shift で続きを選ぶときに使う。 */
  const anchorRef = useRef<number>(undefined);
  const isDraggingRef = useRef(false);
  const isTouchRef = useRef(false);

  const begin = (index: number, isExtending: boolean): Selecting => {
    const anchor = isExtending ? (anchorRef.current ?? index) : index;
    anchorRef.current = anchor;
    return { anchor, end: index };
  };
  const finish = (range: Selecting) => {
    const { from, to } = toRange(range);
    const on = toDiffLinesTarget(path, rows.slice(from, to + 1));
    setSelecting(undefined);
    if (on !== undefined) onStart?.(on);
  };

  useWindowEvent("pointerup", () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (selecting !== undefined) finish(selecting);
  });
  useWindowEvent("pointercancel", () => {
    isDraggingRef.current = false;
    setSelecting(undefined);
  });

  const move = (event: KeyboardEvent, index: number) => {
    const next = findNextRow(rows, index, event.key === "ArrowDown" ? 1 : -1);
    const button = event.currentTarget.querySelector<HTMLElement>(
      `[data-row="${next}"] .diff-row-numbers`,
    );
    if (button === null) return;
    event.preventDefault();
    button.focus();
    setSelecting(event.shiftKey ? { anchor: selecting?.anchor ?? index, end: next } : undefined);
  };

  return {
    handlers: {
      onClick: (event: MouseEvent) => {
        const index = findButtonRow(event.target);
        // マウスでは、離したときに書き始めている。
        if (index === undefined || (event.detail !== 0 && !isTouchRef.current)) return;
        finish(selecting ?? begin(index, event.shiftKey));
      },
      onKeyDown: (event: KeyboardEvent) => {
        const index = findButtonRow(event.target);
        if (index === undefined) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") move(event, index);
      },
      onMouseDown: (event: MouseEvent) => {
        // 引いているあいだに、コードの文字を選ばない。
        if (findButtonRow(event.target) !== undefined) event.preventDefault();
      },
      onPointerDown: (event: PointerEvent) => {
        isTouchRef.current = event.pointerType === "touch";
        const index = findButtonRow(event.target);
        // 指では、引くとスクロールするので、押したときだけ書き始める。
        if (index === undefined || isTouchRef.current || event.button !== 0) return;
        isDraggingRef.current = true;
        setSelecting(begin(index, event.shiftKey));
      },
      onPointerOver: ({ target }: PointerEvent) => {
        if (!isDraggingRef.current || selecting === undefined) return;
        const end = findRow(target);
        if (end !== undefined && end !== selecting.end) setSelecting({ ...selecting, end });
      },
    },
    selected: selecting && toRange(selecting),
  };
}

function toRange({ anchor, end }: Selecting): RowRange {
  return { from: Math.min(anchor, end), to: Math.max(anchor, end) };
}

/** 上か下の、行番号のある行。なければ -1。 */
function findNextRow(rows: readonly DiffRow[], index: number, step: -1 | 1): number {
  if (step === 1) return rows.findIndex((row, next) => next > index && isNumbered(row));
  return rows.findLastIndex((row, next) => next < index && isNumbered(row));
}

/** 押した行番号のある行。行番号でなければ undefined。 */
function findButtonRow(target: EventTarget): number | undefined {
  return findRow(target, "[data-row] button.diff-row-numbers");
}

function findRow(target: EventTarget, selector = "[data-row]"): number | undefined {
  if (!(target instanceof Element)) return undefined;
  const row = target.closest(selector)?.closest<HTMLElement>("[data-row]");
  return row?.dataset.row === undefined ? undefined : Number(row.dataset.row);
}

function isNumbered({ kind }: DiffRow): boolean {
  return kind !== "heading" && kind !== "note";
}
