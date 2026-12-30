import { Popover } from "@mantine/core";
import { ArrowDown, ArrowUp, Funnel } from "lucide-react";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import type { ColumnDrag } from "../../../../shared/lib/pointer";
import { ColumnMenu, type ColumnMenuProps } from "./table-column-menu";

export type { ColumnActions } from "./table-column-menu";

export type TableColumnHeaderProps = Omit<ColumnMenuProps, "onClose"> & {
  readonly drag: ColumnDrag;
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
