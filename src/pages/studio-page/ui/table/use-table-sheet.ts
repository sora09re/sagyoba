import { useState } from "react";
import {
  addTableRow,
  duplicateTableRow,
  readTable,
  type RowPlace,
  type Table,
  type TableEdit,
} from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import type { HtmlAnswers } from "../html-document/use-html-answers";
import { toCheckboxColumns } from "./checkbox-columns";
import { toColumnActions } from "./column-actions";
import type { CellPlace } from "./table-row-view";
import { useColumnLooks } from "./use-column-looks";
import { useRowSelection } from "./use-row-selection";
import { useOpenRow } from "./use-open-row";
import { useTableState } from "./use-table-state";

type TableSheetInput = {
  readonly answers: HtmlAnswers;
  readonly onEdit: (edit: TableEdit) => void;
  readonly table: Table;
};

/** 表の画面の状態と操作。 */
export function useTableSheet({ answers, onEdit, table }: TableSheetInput) {
  const { columns, rows } = table;
  const looks = useColumnLooks(answers);
  const checkboxes = toCheckboxColumns(table, looks.read);
  const state = useTableState(table, checkboxes);
  const [editing, setEditing] = useState<CellPlace>();
  const opened = useOpenRow(table, onEdit);
  const selection = useRowSelection({ onEdit, shown: state.matched });
  const removeRows = () => {
    // 名前が同じ行の詳細に、入れ替わらないようにする。
    opened.close();
    selection.remove();
  };
  useDeleteSelectionShortcut({
    enabled: selection.ids.size > 0,
    onDeleteSelection: removeRows,
  });

  /** edit で place に行を足し、すぐ書けるようにする。 */
  const addRowAt = (place: RowPlace, edit: TableEdit) => {
    // 開いたままだと、番号がずれて詳細が作り直され、書く所からフォーカスを奪う。
    opened.close();
    selection.clear();
    const target = rows.find(({ id }) => id === place.rowId);
    state.showNewRow((target?.number ?? rows.length) + 1);
    onEdit((text) => {
      const next = edit(text);
      if (next === text) return text;
      const before = readTable(text).rows;
      const index = before.findIndex(({ id }) => id === place.rowId);
      const added = place.side === "above" ? index : index + 1;
      const row = readTable(next).rows.at(index === -1 ? -1 : added);
      if (row !== undefined) setEditing({ columnId: columns[0].id, rowId: row.id });
      return next;
    });
  };

  return {
    addRow: () => {
      state.showNewRow(rows.length + 1);
      onEdit(addTableRow());
      // 足した行は、1列目が空の行のうち最後のもの。届いたら、すぐ書けるようにする。
      const emptyCount = rows.filter(({ writtenName }) => writtenName === "").length;
      setEditing({ columnId: columns[0].id, rowId: `#${emptyCount}` });
    },
    checkboxes,
    columnActions: toColumnActions({ columns, edit: onEdit, looks, state }),
    editing,
    isTinted: (columnName: string) => looks.read("tint", columnName) === true,
    menu: {
      isOrdered: state.sort === undefined,
      onAdd: (place: RowPlace) => {
        addRowAt(place, addTableRow(place));
      },
      onDuplicate: (rowId: string) => {
        addRowAt({ rowId, side: "below" }, duplicateTableRow(rowId));
      },
      onRemove: removeRows,
      selection,
      shown: state.matched,
    },
    opened,
    setEditing,
    state,
  };
}
