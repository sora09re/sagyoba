import { useState } from "react";
import {
  moveTableRows,
  readTable,
  removeTableRows,
  toMovedRows,
  type RowPlace,
  type TableEdit,
  type TableRow,
} from "../../../../entities/flowchart";

/** only はその行だけ、toggle は1行ずつ足すか外す、range は前に選んだ行からそこまで。 */
export type SelectMode = "only" | "range" | "toggle";

type RowSelectionInput = {
  readonly onEdit: (edit: TableEdit) => void;
  /** 検索と絞り込みに合う行を、画面の順に並べたもの。 */
  readonly shown: readonly TableRow[];
};

const none: ReadonlySet<string> = new Set();

/** まとめて動かしたり消したりする行。隠れた行は、選んだ後に隠れたものも、選んでいないことにする。 */
export function useRowSelection({ onEdit, shown }: RowSelectionInput) {
  const [marked, setMarked] = useState(none);
  /** Shift を押して選ぶときの、範囲の始まり。 */
  const [anchorId, setAnchorId] = useState<string>();
  const rows = shown.filter(({ id }) => marked.has(id));
  const ids: ReadonlySet<string> = new Set(rows.map(({ id }) => id));
  const clear = () => {
    setMarked(none);
    setAnchorId(undefined);
  };
  const selectOnly = (rowId: string) => {
    setMarked(new Set([rowId]));
    setAnchorId(rowId);
  };

  return {
    clear,
    ids,
    isAll: rows.length > 0 && rows.length === shown.length,
    /** rowId が選んだ行の1つなら選んだ行をまとめて、そうでなければその行だけを動かす。 */
    move: (rowId: string, place: RowPlace) => {
      const moved = ids.has(rowId) ? ids : new Set([rowId]);
      onEdit((text) => {
        const before = readTable(text).rows;
        const next = moveTableRows(moved, place)(text);
        // 同じ名前の行を越えると ID が入れ替わるので、動いた先の ID で選び直す。
        const order = toMovedRows(before, moved, place);
        const after = readTable(next).rows.filter((_, index) => moved.has(order[index].id));
        setMarked(new Set(after.map(({ id }) => id)));
        setAnchorId(after.at(0)?.id);
        return next;
      });
    },
    remove: () => {
      onEdit(removeTableRows(ids));
      clear();
    },
    /** 選んだ行。画面に出ている順。 */
    rows,
    select: (rowId: string, mode: SelectMode) => {
      const from = shown.findIndex(({ id }) => id === anchorId);
      const to = shown.findIndex(({ id }) => id === rowId);
      if (mode === "range" && from !== -1) {
        const range = shown.slice(Math.min(from, to), Math.max(from, to) + 1);
        setMarked(new Set(range.map(({ id }) => id)));
      } else if (mode === "toggle") {
        const others = [...ids].filter((id) => id !== rowId);
        setMarked(new Set(ids.has(rowId) ? others : [...others, rowId]));
        setAnchorId(rowId);
      } else selectOnly(rowId);
    },
    /** メニューを開いた行。選んだ行の中なら、選んだ行のまとまりを残す。 */
    selectForMenu: (rowId: string) => {
      if (!ids.has(rowId)) selectOnly(rowId);
    },
    toggleAll: () => {
      if (rows.length === shown.length) clear();
      else setMarked(new Set(shown.map(({ id }) => id)));
    },
  };
}

export type RowSelection = ReturnType<typeof useRowSelection>;
