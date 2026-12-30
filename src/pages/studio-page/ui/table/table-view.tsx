import { toTableText, type TableDocument } from "../../../../entities/flowchart";
import { addTableColumn, readTable, type TableEdit } from "../../../../entities/table";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { PaneTools } from "../pane-chrome/pane-tools";
import type { HtmlAnswers } from "../html-document/use-html-answers";
import { EmptyTable } from "./empty-table";
import { TableSheet } from "./table-sheet";
import "./table.css";

type TableViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: TableDocument;
  readonly onEdit: (edit: TableEdit) => Promise<void>;
};

/** TSV の表の画面。1行目を列の名前、2行目からを1件ずつの行として出す。 */
export function TableView({ answers, document, onEdit }: TableViewProps) {
  const table = readTable(toTableText(document));
  const edit = (change: TableEdit) => void onEdit(change);
  const addColumn = (name: string) => {
    edit(addTableColumn(name));
  };

  return (
    <section aria-label={document.title} className="app-panel table-document">
      <PaneTools>
        <HistoryButtons size="md" />
      </PaneTools>
      {table.columns.length === 0 ? (
        <EmptyTable onAddColumn={addColumn} onEdit={edit} />
      ) : (
        <TableSheet
          answers={answers}
          label={document.title}
          table={table}
          onAddColumn={addColumn}
          onEdit={edit}
        />
      )}
    </section>
  );
}
