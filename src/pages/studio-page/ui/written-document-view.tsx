import { toFileKind, type WrittenDocument } from "../../../entities/flowchart";
import type { TableEdit } from "../../../entities/table";
import { DiffDocumentView } from "./diff-document/diff-document-view";
import { HtmlDocumentView } from "./html-document/html-document-view";
import type { HtmlAnswers } from "./html-document/use-html-answers";
import { KanbanBoard } from "./kanban/kanban-board";
import { MarkdownEditor } from "./markdown-editor/markdown-editor";
import { ScrapView } from "./scrap/scrap-view";
import { TableView } from "./table/table-view";

type WrittenDocumentViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: WrittenDocument;
  readonly onChangeText: (shown: string, next: string) => Promise<void>;
  readonly onEditNote: (edit: (text: string) => string) => Promise<void>;
  readonly onEditTable: (edit: TableEdit) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** ノートと表は書けて、HTML と差分は見るだけ。印のあるノートは、カンバンかスクラップとして出す。 */
export function WrittenDocumentView({
  answers,
  document,
  onChangeText,
  onEditNote,
  onEditTable,
  onOpenFile,
}: WrittenDocumentViewProps) {
  if (document.type === "diff") return <DiffDocumentView document={document} />;
  if (document.type === "table") {
    return <TableView answers={answers} document={document} onEdit={onEditTable} />;
  }
  if (document.type === "html") {
    return <HtmlDocumentView answers={answers} document={document} onOpenFile={onOpenFile} />;
  }
  const kind = toFileKind(document);
  if (kind === "kanban") {
    return <KanbanBoard document={document} onEdit={onEditNote} onOpenFile={onOpenFile} />;
  }
  return kind === "scrap" ? (
    <ScrapView document={document} onEdit={onEditNote} onOpenFile={onOpenFile} />
  ) : (
    <MarkdownEditor document={document} onChangeText={onChangeText} onOpenFile={onOpenFile} />
  );
}
