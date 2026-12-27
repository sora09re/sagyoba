import { useState } from "react";
import {
  readTable,
  removeTableRows,
  type Table,
  type TableEdit,
} from "../../../../entities/flowchart";

/** 詳細を開いた行。1列目の値を変えると行の ID も変わるので、前の ID も覚えて、開いたままにする。 */
export function useOpenRow(table: Table, onEdit: (edit: TableEdit) => void) {
  const [ids, setIds] = useState<readonly string[]>([]);
  const row = ids
    .map((id) => table.rows.find((candidate) => candidate.id === id))
    .find((candidate) => candidate !== undefined);

  return {
    close: () => {
      setIds([]);
    },
    /** 開いた行を変える。行は動かないので、変えた後も同じ番号の行を開いておく。 */
    edit: (rowId: string, change: TableEdit) => {
      onEdit((text) => {
        const next = change(text);
        const index = readTable(text).rows.findIndex(({ id }) => id === rowId);
        const renamed = readTable(next).rows.at(index)?.id;
        // 変えてすぐ閉じたときに、また開かないようにする。
        if (index !== -1 && renamed !== undefined)
          setIds((current) => (current.includes(rowId) ? [renamed, rowId] : current));
        return next;
      });
    },
    remove: (rowId: string) => {
      onEdit(removeTableRows(new Set([rowId])));
      setIds([]);
    },
    open: (rowId: string) => {
      setIds([rowId]);
    },
    row,
  };
}
