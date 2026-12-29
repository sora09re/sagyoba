import { Popover } from "@mantine/core";
import { ArrowDown, ArrowUp, Funnel } from "lucide-react";
import { useState } from "react";
import type { TableColumn } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import type { ColumnDrag } from "../../../../shared/ui/controls";
import { ColumnMenu } from "./table-column-menu";
import type { TableSort } from "./table-rows";
import type { ColumnLook } from "./use-column-looks";

export type ColumnActions = {
  readonly onFilter: (columnId: string, values: ReadonlySet<string>) => void;
  readonly onLook: (look: ColumnLook, columnName: string, isOn: boolean) => void;
  readonly onMove: (columnId: string, toIndex: number) => void;
  readonly onRemove: (columnId: string) => void;
  readonly onRename: (columnId: string, name: string) => void;
  readonly onSort: (sort: TableSort | undefined) => void;
};

export type TableColumnHeaderProps = {
  readonly actions: ColumnActions;
  readonly column: TableColumn;
  readonly columnCount: number;
  readonly drag: ColumnDrag;
  /** 絞り込みに選んだ値。 */
  readonly filter: ReadonlySet<string> | undefined;
  /** 左から数えた、0から始まる番号。1列目は行の名前になる。 */
  readonly index: number;
  readonly isCheckbox: boolean;
  readonly isTinted: boolean;
  /** この列で並べているときの向き。 */
  readonly sort: TableSort | undefined;
  readonly values: readonly string[];
};

/** 列の名前。押すと、並べ替え、絞り込み、見せ方、列の移動、名前の変更、削除を選べる。 */
export function TableColumnHeader(props: TableColumnHeaderProps) {
  const { column, columnCount, drag, filter, index, sort } = props;
  const [isOpen, setIsOpen] = useState(false);
  const isDescending = sort?.isDescending;
  const SortIcon = isDescending === true ? ArrowDown : ArrowUp;
  return (
    <th
      aria-sort={toAriaSort(isDescending)}
      aria-label={column.name}
      className="table-column-header"
      data-column-index={index}
      data-dragged={drag.draggedIndex === index}
      data-drop-side={drag.toDropSide(index, columnCount)}
      scope="col"
      {...drag.toHeaderProps(index, column.name)}
    >
      <Popover
        opened={isOpen}
        position="bottom-start"
        shadow="md"
        trapFocus
        width={240}
        onChange={setIsOpen}
      >
        <Popover.Target>
          <button
            aria-label={t("列「{0}」の操作", column.name)}
            type="button"
            onClick={() => {
              setIsOpen(!isOpen);
            }}
          >
            <span>{column.name}</span>
            {sort !== undefined && <SortIcon aria-hidden="true" size={14} />}
            {filter !== undefined && <Funnel aria-hidden="true" size={13} />}
          </button>
        </Popover.Target>
        <Popover.Dropdown className="table-column-menu">
          <ColumnMenu
            {...props}
            onClose={() => {
              setIsOpen(false);
            }}
          />
        </Popover.Dropdown>
      </Popover>
    </th>
  );
}

function toAriaSort(isDescending: boolean | undefined) {
  if (isDescending === undefined) return "none";
  return isDescending ? "descending" : "ascending";
}
