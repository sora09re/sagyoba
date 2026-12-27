import { checkTableCell, setTableCell, type Table } from "../../../../entities/flowchart";
import { TableRowDetails } from "./table-row-details";
import type { useOpenRow } from "./use-open-row";

/** 開いている行の詳細。開いていなければ、何も出さない。 */
export function OpenedRow({
  checkboxes,
  columns,
  opened,
}: Pick<Table, "columns"> & {
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly opened: ReturnType<typeof useOpenRow>;
}) {
  const { row } = opened;
  return (
    row !== undefined && (
      <TableRowDetails
        // 1列目を変えても作り直さず、フォーカスを残す。別の行を開いたら、書きかけを持ち越さない。
        key={row.number}
        checkboxes={checkboxes}
        columns={columns}
        row={row}
        onChange={(columnId, text) => {
          opened.edit(row.id, setTableCell(row.id, columnId, text));
        }}
        onCheck={(columnId, isChecked) => {
          opened.edit(row.id, checkTableCell(row.id, columnId, isChecked));
        }}
        onClose={opened.close}
        onRemove={() => {
          opened.remove(row.id);
        }}
      />
    )
  );
}
