import { readNoteKind } from "../document/markdown-document";
import { isWrittenDocument } from "../document/markdown-types";
import type { StudioFile } from "./types";

/** 画面で見分けるファイルの種類。会話とカンバンは、印の付いたノート。 */
export type FileKind = "chat" | "diagram" | "diff" | "html" | "kanban" | "note" | "table";

export function toFileKind(file: StudioFile): FileKind {
  if (!isWrittenDocument(file)) return "diagram";
  return file.type === "markdown" ? readNoteKind(file.text) : file.type;
}
