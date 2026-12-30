import {
  moveTableColumn,
  removeTableColumn,
  renameTableColumn,
  type Table,
  type TableEdit,
} from "../../../../entities/table";
import type { TableSort } from "./table-rows";
import type { ColumnLook, useColumnLooks } from "./use-column-looks";
import type { TableState } from "./use-table-state";

export type ColumnActions = {
  readonly onFilter: (columnId: string, values: ReadonlySet<string>) => void;
  readonly onLook: (look: ColumnLook, columnName: string, isOn: boolean) => void;
  readonly onMove: (columnId: string, toIndex: number) => void;
  readonly onRemove: (columnId: string) => void;
  readonly onRename: (columnId: string, name: string) => void;
  readonly onSort: (sort: TableSort | undefined) => void;
};

type ColumnActionsInput = Pick<Table, "columns"> & {
  readonly edit: (edit: TableEdit) => void;
  readonly looks: ReturnType<typeof useColumnLooks>;
  readonly state: TableState;
};

/** 列の名前から開くメニューの操作。 */
export function toColumnActions({
  columns,
  edit,
  looks,
  state,
}: ColumnActionsInput): ColumnActions {
  return {
    onFilter: state.setFilter,
    onMove: (columnId, toIndex) => {
      edit(moveTableColumn(columnId, toIndex));
    },
    onRemove: (columnId) => {
      edit(removeTableColumn(columnId));
    },
    onRename: (columnId, name) => {
      edit(renameTableColumn(columnId, name));
      // 見せ方は列の名前で残しているので、新しい名前に引き継ぐ。
      const column = columns.find(({ id }) => id === columnId);
      if (column !== undefined) looks.keep(column.name, name);
    },
    onLook: looks.write,
    onSort: state.setSort,
  };
}
