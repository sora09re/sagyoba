import { readTable } from "../../../../entities/flowchart";
import { toTints } from "./table-rows";
import "./table.css";

/** 「新規作成」に出す、テーブルの見本。 */
export function TableSample({ text }: { readonly text: string }) {
  const { columns, rows } = readTable(text);
  const tints = toTints(rows.map(({ cells }) => cells[1]));
  return (
    <div aria-hidden="true" className="table-sample">
      {columns.map(({ id, name }) => (
        <strong key={id}>{name}</strong>
      ))}
      {rows.flatMap(({ cells, id: rowId }) =>
        columns.map(({ id }, index) => (
          <span key={`${rowId} ${id}`}>
            <span
              className="table-cell-text"
              data-tint={index === 1 ? tints.get(cells[index]) : undefined}
            >
              {cells[index]}
            </span>
          </span>
        )),
      )}
    </div>
  );
}
