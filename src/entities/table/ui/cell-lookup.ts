import { readChecked } from "../model/table-checkbox";
import type { Table, TableRow } from "../model/table-text";
import type { CellPlace } from "./table-row-view";
import { readCell, type FocusedCell } from "./use-cell-focus";

type CellLookupInput = {
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columns: Table["columns"];
  /** 画面に出ている行。 */
  readonly rows: readonly TableRow[];
};

/** 画面の要素や、セルの指し方から、表の中のセルを探す。 */
export function toCellLookup({ checkboxes, columns, rows }: CellLookupInput) {
  const findCell = ({ columnId, rowId }: CellPlace): FocusedCell | undefined => {
    const row = rows.find(({ id }) => id === rowId);
    const column = columns.findIndex(({ id }) => id === columnId);
    return row === undefined ? undefined : { column, row: row.number };
  };
  const readText = ({ columnId, rowId }: CellPlace): string => {
    const column = columns.findIndex(({ id }) => id === columnId);
    return rows.find(({ id }) => id === rowId)?.cells[column] ?? "";
  };
  return {
    findCell,
    findPlace: (target: EventTarget): CellPlace | undefined => {
      const cell = readCell(target);
      const row = rows.find(({ number }) => number === cell?.row);
      const column = cell === undefined ? undefined : columns.at(cell.column);
      return column === undefined || row === undefined
        ? undefined
        : { columnId: column.id, rowId: row.id };
    },
    /** 印が付いているか。チェックボックスで出していないセルでは undefined。 */
    readBox: (place: CellPlace): boolean | undefined =>
      checkboxes.has(place.columnId) ? readChecked(readText(place)) : undefined,
    readText,
  };
}
