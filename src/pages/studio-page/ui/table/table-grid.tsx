import { useRef, type CSSProperties } from "react";
import type { Table, TableEdit } from "../../../../entities/table";
import { useColumnDrag } from "../../../../shared/ui/controls";
import type { ColumnActions } from "./table-column-header";
import { TableHead } from "./table-head";
import type { RowMenuActions } from "./table-row-menu";
import { TableRowView, type CellPlace } from "./table-row-view";
import { readColumnValues, toCandidates, toColumnWidth, toTints } from "./table-rows";
import { useGridCells } from "./use-grid-cells";
import { useRowDrag } from "./use-row-drag";
import type { TableState } from "./use-table-state";

type TableGridProps = {
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columnActions: ColumnActions;
  /** 書いているセル。 */
  readonly editing: CellPlace | undefined;
  readonly isTinted: (columnName: string) => boolean;
  readonly label: string;
  /** 選んだ行への操作。 */
  readonly menu: RowMenuActions;
  /** 渡すと、最後の列の名前の右に、列を足すボタンを出す。 */
  readonly onAddColumn: ((name: string) => void) | undefined;
  readonly onChangeEditing: (place?: CellPlace) => void;
  readonly onEdit: (edit: TableEdit) => void;
  readonly onOpenRow: (rowId: string) => void;
  readonly openRowId: string | undefined;
  readonly state: TableState;
  readonly table: Table;
};

/** 表のセル。押すと書け、矢印キーで移れる。 */
export function TableGrid({
  checkboxes,
  columnActions,
  editing,
  isTinted,
  label,
  menu,
  onAddColumn,
  onChangeEditing,
  onEdit,
  onOpenRow,
  openRowId,
  state,
  table,
}: TableGridProps) {
  const gridRef = useRef<HTMLTableElement>(null);
  const { columns } = table;
  const { gridProps, rowActions, tabCell } = useGridCells({
    checkboxes,
    columns,
    editing,
    gridRef,
    onChangeEditing,
    onEdit,
    onEnterCell: menu.selection.clear,
    onOpenRow,
    rows: state.rows,
  });
  const columnDrag = useColumnDrag({
    // 1列目は行の名前で、コメントがその値で行を指すので、動かさない。
    fixedCount: 1,
    onMove: (from, to) => {
      columnActions.onMove(columns[from].id, to);
    },
  });
  const widths = columns.map((_, index) => `${toColumnWidth(table, index)}px`);
  const values = columns.map(({ id }, index) =>
    readColumnValues(table.rows, index, checkboxes.has(id)),
  );
  const candidates = columns.map((_, index) => toCandidates(table.rows, index));
  const tints = columns.map(({ name }, index) =>
    isTinted(name) ? toTints(values[index]) : undefined,
  );

  return (
    <table
      ref={gridRef}
      aria-label={label}
      aria-multiselectable
      aria-rowcount={table.rows.length + 1}
      className="table-grid"
      style={toColumnStyle(widths)}
      tabIndex={-1}
      {...gridProps}
      {...columnDrag.boardProps}
    >
      <TableHead
        checkboxes={checkboxes}
        columnActions={columnActions}
        columns={columns}
        drag={columnDrag}
        isTinted={isTinted}
        selection={menu.selection}
        state={state}
        values={values}
        onAddColumn={onAddColumn}
      />
      <TableBody
        candidates={candidates}
        checkboxes={checkboxes}
        columns={columns}
        editing={editing}
        menu={menu}
        openRowId={openRowId}
        rowActions={rowActions}
        state={state}
        tabCell={tabCell}
        tints={tints}
      />
    </table>
  );
}

type TableBodyProps = Pick<
  TableGridProps,
  "checkboxes" | "editing" | "menu" | "openRowId" | "state"
> &
  Pick<ReturnType<typeof useGridCells>, "rowActions" | "tabCell"> & {
    /** 列ごとの、入力の候補。 */
    readonly candidates: readonly (readonly string[])[];
    readonly columns: Table["columns"];
    /** 列ごとの、値の色。 */
    readonly tints: readonly (ReadonlyMap<string, number> | undefined)[];
  };

/** 1件ずつの行。列で並べていないあいだは、左の番号で並べ替えられる。 */
function TableBody({
  candidates,
  checkboxes,
  columns,
  editing,
  menu,
  openRowId,
  rowActions,
  state: { rows },
  tabCell,
  tints,
}: TableBodyProps) {
  const { ids, move } = menu.selection;
  const drag = useRowDrag({ isEnabled: menu.isOrdered, onMove: move, selectedIds: ids });
  return (
    <tbody className="table-rows" {...drag.bodyProps}>
      {rows.map((row) => (
        <TableRowView
          key={row.id}
          actions={rowActions}
          candidates={candidates}
          checkboxes={checkboxes}
          columns={columns}
          drag={drag}
          editingColumnId={editing?.rowId === row.id ? editing.columnId : undefined}
          isOpen={openRowId === row.id}
          menu={menu}
          row={row}
          tabColumn={tabCell.row === row.number ? tabCell.column : undefined}
          tints={tints}
        />
      ))}
    </tbody>
  );
}

function toColumnStyle(
  widths: readonly string[],
): CSSProperties & { readonly "--table-columns": string } {
  return { "--table-columns": widths.join(" ") };
}
