import { isBooleanColumn } from "../model/table-checkbox";
import type { Table } from "../model/table-text";
import type { useColumnLooks } from "./use-column-looks";

/**
 * チェックボックスで出す列の ID。人が選んでいなければ、値が真偽値だけの列を選ぶ。
 * 1列目は行の名前で、同じ値を使えないので入れない。
 */
export function toCheckboxColumns(
  { columns, rows }: Table,
  read: ReturnType<typeof useColumnLooks>["read"],
): ReadonlySet<string> {
  const shown = columns.filter(
    ({ name }, index) =>
      index > 0 &&
      (read("checkbox", name) ?? isBooleanColumn(rows.map(({ cells }) => cells[index]))),
  );
  return new Set(shown.map(({ id }) => id));
}
