import type { MouseEvent } from "react";
import { t } from "../../../../shared/lib/i18n";
import type { RowSelection, SelectMode } from "./use-row-selection";

type TableRowNumberProps = {
  readonly isMovable: boolean;
  readonly number: number;
  readonly rowId: string;
  readonly selection: RowSelection;
};

/** 行の番号。押すと行を選ぶ。Shift で範囲を、⌘ か Ctrl で1行ずつ選び足す。 */
export function TableRowNumber({ isMovable, number, rowId, selection }: TableRowNumberProps) {
  return (
    <button
      aria-label={t("{0}行目を選択", number)}
      aria-pressed={selection.ids.has(rowId)}
      className="table-row-number"
      data-movable={isMovable}
      type="button"
      onClick={(event) => {
        // Safari は、押したボタンにフォーカスを移さない。
        event.currentTarget.focus();
        selection.select(rowId, toSelectMode(event));
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") selection.clear();
      }}
    >
      {number}
    </button>
  );
}

function toSelectMode({ ctrlKey, metaKey, shiftKey }: MouseEvent): SelectMode {
  if (shiftKey) return "range";
  // 指で押す画面では、Shift も ⌘ も押せないので、押すたびに選び足す。
  const isTouch = globalThis.matchMedia("(hover: none)").matches;
  return ctrlKey || metaKey || isTouch ? "toggle" : "only";
}
