/** .mmd と .md と .html と .diff と .tsv のファイルとの同期のための公開口。図の種類によらず使う。 */
export { importDiagramFile } from "./diagram-file-import";
export { alignDiagramFile, mergeDiagramFile, toDiagramFileElements } from "./diagram-file-merge";
export type { DiagramFileSource } from "./diagram-file-text";
export {
  moveDiagramFileText,
  toDiagramContentKey,
  toDiagramFileKey,
  writeDiagramFileText,
} from "../document/document-file-text";
export { hasFlowchartChanges, type FlowchartChanges } from "../flowchart/flowchart-file-merge";
export { isUntitledImport } from "./untitled-import";
export {
  chatTemplate,
  editKanbanDocument,
  editMarkdownText,
  kanbanTemplate,
  markdownTemplate,
  renameMarkdownDocument,
  toTextChange,
} from "../document/markdown-document";
export { toFileKind, type FileKind } from "./file-kind";
export { isWrittenDocument } from "../document/markdown-types";
export type {
  DiffDocument,
  HtmlDocument,
  MarkdownDocument,
  TableDocument,
  WrittenDocument,
} from "../document/markdown-types";
export { readDiffDocument } from "../document/diff-document";
export { editTableDocument, tableTemplate, toTableText } from "../document/table-document";
