import { Checkbox } from "@mantine/core";
import { readChecked } from "../model/table-checkbox";
import type { Table, TableRow } from "../model/table-text";
import { t } from "@/shared/lib/i18n";
import { CommentLink } from "@/shared/ui/file-links";
import { toCellParts } from "./cell-links";
import { CellInput, type NextCell } from "./cell-input";
import { TableRowHeader } from "./table-row-header";
import type { RowMenuActions } from "./table-row-menu";
import type { RowDrag } from "./use-row-drag";

/** 1つのセルを指す。 */
export type CellPlace = { readonly columnId: string; readonly rowId: string };

export type RowActions = {
  readonly onCheck: (place: CellPlace, isChecked: boolean) => void;
  readonly onCancel: () => void;
  readonly onCommit: (place: CellPlace, text: string, next: NextCell | undefined) => void;
  readonly onOpen: (rowId: string) => void;
  readonly onPasteCells: (place: CellPlace, cells: readonly (readonly string[])[]) => void;
};

type TableRowViewProps = {
  readonly actions: RowActions;
  /** 列ごとの、入力の候補。 */
  readonly candidates: readonly (readonly string[])[];
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columns: Table["columns"];
  readonly drag: RowDrag;
  /** この行で書いている列。 */
  readonly editingColumnId: string | undefined;
  readonly isOpen: boolean;
  readonly menu: RowMenuActions;
  readonly row: TableRow;
  /** Tab キーで表に入ったときに、フォーカスを受けるセルの列。ほかの行にあれば undefined。 */
  readonly tabColumn: number | undefined;
  /** 列ごとの、値の色。色を付けない列では undefined。 */
  readonly tints: readonly (ReadonlyMap<string, number> | undefined)[];
};

/** 表の1行。左に、ファイルでの番号とコメントの印を置く。 */
export function TableRowView({
  actions,
  candidates,
  checkboxes,
  columns,
  drag,
  editingColumnId,
  isOpen,
  menu,
  row,
  tabColumn,
  tints,
}: TableRowViewProps) {
  const { cells, id, number } = row;
  return (
    <tr
      aria-selected={menu.selection.ids.has(id)}
      className="table-row"
      data-card-id={id}
      data-dragged={drag.draggedIds.has(id)}
      data-drop-side={drag.toDropSide(id)}
      data-open={isOpen}
    >
      <TableRowHeader drag={drag} menu={menu} row={row} onOpen={actions.onOpen} />
      {columns.map(({ id: columnId, name }, index) => {
        const place = { columnId, rowId: id };
        const isEditing = editingColumnId === columnId;
        const isChecked = checkboxes.has(columnId) ? readChecked(cells[index]) : undefined;
        const label = t("{0}行目の「{1}」", number, name);
        return (
          <td
            key={columnId}
            className="table-cell"
            data-cell-column={index}
            data-cell-row={number}
            data-checkbox={isChecked !== undefined}
            data-editing={isEditing}
            tabIndex={tabColumn === index ? 0 : -1}
          >
            {isEditing ? (
              <CellInput
                candidates={candidates[index]}
                label={label}
                text={cells[index]}
                onCancel={actions.onCancel}
                onCommit={(text, next) => {
                  actions.onCommit(place, text, next);
                }}
                onPasteCells={(copied) => {
                  actions.onPasteCells(place, copied);
                }}
              />
            ) : (
              <CellValue
                isChecked={isChecked}
                label={label}
                text={cells[index]}
                tint={tints[index]?.get(cells[index])}
                onCheck={(next) => {
                  actions.onCheck(place, next);
                }}
              />
            )}
          </td>
        );
      })}
    </tr>
  );
}

function CellValue({
  isChecked,
  label,
  onCheck,
  text,
  tint,
}: {
  /** チェックボックスで出さないセルでは undefined。 */
  readonly isChecked: boolean | undefined;
  readonly label: string;
  readonly onCheck: (isChecked: boolean) => void;
  readonly text: string;
  readonly tint: number | undefined;
}) {
  if (isChecked !== undefined) {
    return (
      <Checkbox
        aria-label={label}
        checked={isChecked}
        className="table-cell-checkbox"
        size="xs"
        tabIndex={-1}
        onChange={(event) => {
          onCheck(event.currentTarget.checked);
        }}
      />
    );
  }
  return (
    <span className="table-cell-text" data-tint={tint}>
      {toCellParts(text).map(({ href, start, text: shown }) =>
        href === undefined ? (
          shown
        ) : (
          <CommentLink key={start} href={href}>
            {shown}
          </CommentLink>
        ),
      )}
    </span>
  );
}
