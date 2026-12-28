import { toFileKind, type WrittenDocument } from "@/entities/studio-file";
import { type KanbanEdit, KanbanBoard } from "@/entities/kanban";
import { type TableEdit, TableView } from "@/entities/table";
import { DiffDocumentView } from "@/entities/diff-document";
import { HtmlDocumentView } from "@/entities/html-document";
import type { HtmlAnswers } from "@/shared/api";
import { MarkdownEditor } from "@/entities/markdown";

type WrittenDocumentViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: WrittenDocument;
  readonly onChangeText: (shown: string, next: string) => Promise<void>;
  readonly onEditKanban: (edit: KanbanEdit) => Promise<void>;
  readonly onEditTable: (edit: TableEdit) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** ノートと表は書けて、HTML と差分は見るだけ。印のあるノートは、カンバンとして出す。 */
export function WrittenDocumentView({
  answers,
  document,
  onChangeText,
  onEditKanban,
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
  return toFileKind(document) === "kanban" ? (
    <KanbanBoard document={document} onEdit={onEditKanban} onOpenFile={onOpenFile} />
  ) : (
    <MarkdownEditor document={document} onChangeText={onChangeText} onOpenFile={onOpenFile} />
  );
}
