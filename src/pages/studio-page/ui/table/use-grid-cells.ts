import type { ClipboardEvent, FocusEvent, KeyboardEvent, MouseEvent, RefObject } from "react";
import {
  checkTableCell,
  pasteTableCells,
  setTableCell,
  type Table,
  type TableEdit,
  type TableRow,
} from "../../../../entities/flowchart";
import type { NextCell } from "./cell-input";
import { toCellLookup } from "./cell-lookup";
import { readCopiedTable } from "./copied-table";
import type { CellPlace, RowActions } from "./table-row-view";
import { readCell, useCellFocus } from "./use-cell-focus";

type GridCellsInput = {
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columns: Table["columns"];
  readonly editing: CellPlace | undefined;
  readonly gridRef: RefObject<HTMLElement | null>;
  readonly onChangeEditing: (place?: CellPlace) => void;
  readonly onEdit: (edit: TableEdit) => void;
  /** セルに移ったとき。 */
  readonly onEnterCell: () => void;
  readonly onOpenRow: (rowId: string) => void;
  /** 画面に出ている行。 */
  readonly rows: readonly TableRow[];
};

type CopiedCells = readonly (readonly string[])[];

const arrows: Readonly<Record<string, NextCell | "up" | undefined>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
};

/** セルを押す、キーで移る、写す、貼り付ける操作。 */
export function useGridCells(input: GridCellsInput) {
  const { gridRef, onChangeEditing, onEdit, onEnterCell, rows } = input;
  const focus = useCellFocus(gridRef);
  const lookup = toCellLookup(input);
  const finish = (place: CellPlace, next: NextCell) => {
    const cell = lookup.findCell(place);
    if (cell !== undefined) focus.move(cell, next);
    onChangeEditing();
  };
  const check = (place: CellPlace, isChecked: boolean) => {
    onEdit(checkTableCell(place.rowId, place.columnId, isChecked));
    finish(place, "stay");
  };
  /** セルを書き始める。チェックボックスなら、印を切り替える。 */
  const start = (place: CellPlace) => {
    const isChecked = lookup.readBox(place);
    if (isChecked === undefined) onChangeEditing(place);
    else check(place, !isChecked);
  };
  const paste = (place: CellPlace, cells: CopiedCells) => {
    onEdit(pasteTableCells(toPastePlace(place, rows), cells));
  };
  const rowActions = toRowActions(input, { check, finish, paste });

  const gridProps = {
    // 矢印キーで移れる表であることを、読み上げに伝える。
    role: "grid",
    onBlur: focus.onBlur,
    onClick: ({ target }: MouseEvent) => {
      // チェックボックスそのものを押したときは、onCheck で受け取る。
      if (target instanceof HTMLInputElement) return;
      // リンクは、押すと開く。書くときは、セルのほかの所を押すか、キーで入る。
      if (target instanceof Element && target.closest("a, button") !== null) return;
      const place = lookup.findPlace(target);
      // 文を選んで写せるよう、ドラッグで選んだときは入力欄にしない。
      if (place !== undefined && !hasSelection()) start(place);
    },
    onCopy: (event: ClipboardEvent) => {
      const place = lookup.findPlace(event.target);
      if (place === undefined || !isCellItself(event.target) || hasSelection()) return;
      event.preventDefault();
      // リンクも、書いたままの形で写す。
      event.clipboardData.setData("text/plain", lookup.readText(place));
    },
    onFocus: (event: FocusEvent) => {
      focus.onFocus(event);
      if (readCell(event.target) !== undefined) onEnterCell();
    },
    onKeyDown: (event: KeyboardEvent) => {
      // 入力欄やボタンの中のキーは、そちらで受け取る。
      if (!isCellItself(event.target) || hasModifier(event)) return;
      const cell = readCell(event.target);
      const place = lookup.findPlace(event.target);
      if (cell === undefined || place === undefined) return;
      const action = toKeyAction(event.key, lookup.readBox(place) !== undefined, {
        clear: () => {
          onEdit(setTableCell(place.rowId, place.columnId, ""));
        },
        move: (to) => {
          focus.move(cell, to);
        },
        write: () => {
          start(place);
        },
      });
      if (action === undefined) return;
      event.preventDefault();
      action();
    },
    onPaste: (event: ClipboardEvent) => {
      const place = lookup.findPlace(event.target);
      if (place === undefined || !isCellItself(event.target)) return;
      event.preventDefault();
      const text = event.clipboardData.getData("text/plain").replace(/\r?\n$/u, "");
      paste(place, readCopiedTable(event.clipboardData) ?? [[text]]);
    },
  };

  return { gridProps, rowActions, tabCell: toTabCell(focus.tabCell, rows) };
}

/** 行の中の、入力欄、チェックボックス、ボタンの操作。 */
function toRowActions(
  { editing, onChangeEditing, onEdit, onOpenRow }: GridCellsInput,
  actions: {
    readonly check: (place: CellPlace, isChecked: boolean) => void;
    readonly finish: (place: CellPlace, next: NextCell) => void;
    readonly paste: (place: CellPlace, cells: CopiedCells) => void;
  },
): RowActions {
  return {
    onCancel: () => {
      if (editing !== undefined) actions.finish(editing, "stay");
    },
    onCheck: actions.check,
    onCommit: (place, text, next) => {
      onEdit(setTableCell(place.rowId, place.columnId, text));
      if (next === undefined) onChangeEditing();
      else actions.finish(place, next);
    },
    onOpen: onOpenRow,
    onPasteCells: (place, cells) => {
      actions.paste(place, cells);
      actions.finish(place, "stay");
    },
  };
}

/** 貼り付けるのは、押したセルの行から下の、画面に出ている行。 */
function toPastePlace({ columnId, rowId }: CellPlace, rows: readonly TableRow[]) {
  const from = rows.findIndex(({ id }) => id === rowId);
  return { columnId, rowIds: rows.slice(from).map(({ id }) => id) };
}

function toKeyAction(
  key: string,
  isCheckbox: boolean,
  actions: {
    readonly clear: () => void;
    readonly move: (to: NextCell | "up") => void;
    readonly write: () => void;
  },
): (() => void) | undefined {
  const to = arrows[key];
  if (to !== undefined) {
    return () => {
      actions.move(to);
    };
  }
  if (key === "Enter" || key === "F2" || (key === " " && isCheckbox)) return actions.write;
  return key === "Backspace" || key === "Delete" ? actions.clear : undefined;
}

/** Tab キーで表に入ったときのセル。前にいたセルが隠れていれば、左上のセル。 */
function toTabCell(last: ReturnType<typeof useCellFocus>["tabCell"], rows: readonly TableRow[]) {
  if (last !== undefined && rows.some(({ number }) => number === last.row)) return last;
  return { column: 0, row: rows.at(0)?.number };
}

function isCellItself(target: EventTarget): target is HTMLElement {
  return target instanceof HTMLElement && target.matches(".table-cell");
}

function hasModifier({ altKey, ctrlKey, metaKey }: KeyboardEvent): boolean {
  return altKey || ctrlKey || metaKey;
}

function hasSelection(): boolean {
  return document.getSelection()?.isCollapsed === false;
}
