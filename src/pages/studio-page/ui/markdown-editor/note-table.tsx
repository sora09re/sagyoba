import type { EditorView } from "@codemirror/view";
import { ActionIcon } from "@mantine/core";
import { Code } from "lucide-react";
import { t } from "@/shared/lib/i18n";
import { editTableSource } from "./edited-cell";
import { MarkdownPreview } from "./markdown-preview";
import type { CellDraft } from "./rendered-blocks";
import { TableCellInput } from "./table-cell-input";

type NoteTableProps = {
  readonly cell: CellDraft | undefined;
  readonly dom: HTMLElement;
  readonly onOpenFile: (name: string) => boolean;
  readonly readView: () => EditorView | undefined;
  readonly text: string;
};

/** ノートの表。押したセルを、表のまま書き換えられる。 */
export function NoteTable({ cell, dom, onOpenFile, readView, text }: NoteTableProps) {
  return (
    <div className="note-table">
      <MarkdownPreview
        cellInput={cell && <TableCellInput key={cell.key} readView={readView} text={cell.text} />}
        text={text}
        onOpenFile={onOpenFile}
      />
      <ActionIcon
        aria-label={t("表を Markdown で編集")}
        className="note-table-source-button"
        color="gray"
        size="sm"
        title={t("表を Markdown で編集")}
        variant="default"
        onClick={() => {
          const view = readView();
          if (view !== undefined) editTableSource(view, view.posAtDOM(dom));
        }}
      >
        <Code size={14} />
      </ActionIcon>
    </div>
  );
}
