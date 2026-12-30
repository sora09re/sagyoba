import type { Table } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import type { ColumnDrag } from "../../../../shared/lib/pointer";
import type { ColumnActions } from "./column-actions";
import { AddColumnCell } from "./table-add-buttons";
import { TableColumnHeader } from "./table-column-header";
import type { RowSelection } from "./use-row-selection";
import type { TableState } from "./use-table-state";

type TableHeadProps = {
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columnActions: ColumnActions;
  readonly columns: Table["columns"];
  readonly drag: ColumnDrag;
  readonly isTinted: (columnName: string) => boolean;
  readonly onAddColumn: ((name: string) => void) | undefined;
  readonly selection: RowSelection;
  readonly state: TableState;
  /** 列ごとの、使っている値。 */
  readonly values: readonly (readonly string[])[];
};

/** 列の名前の行。左上の角を押すと、出ている行をすべて選ぶ。 */
export function TableHead({
  checkboxes,
  columnActions,
  columns,
  drag,
  isTinted,
  onAddColumn,
  selection,
  state,
  values,
}: TableHeadProps) {
  return (
    <thead className="table-head-group">
      <tr className="table-head">
        <th aria-label={t("行の番号")} className="table-corner" scope="col">
          <button
            aria-label={t("すべての行を選択")}
            aria-pressed={selection.isAll}
            type="button"
            onClick={selection.toggleAll}
          />
        </th>
        {columns.map((column, index) => (
          <TableColumnHeader
            key={column.id}
            actions={columnActions}
            column={column}
            columnCount={columns.length}
            drag={drag}
            filter={state.filters.get(column.id)}
            index={index}
            isCheckbox={checkboxes.has(column.id)}
            isTinted={isTinted(column.name)}
            sort={state.sort?.columnId === column.id ? state.sort : undefined}
            values={values[index]}
          />
        ))}
        {onAddColumn !== undefined && (
          <AddColumnCell columnCount={columns.length} onAdd={onAddColumn} />
        )}
      </tr>
    </thead>
  );
}
