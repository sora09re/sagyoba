import { readNoteKind } from "@/entities/markdown/@x/studio-file";
import { isWrittenDocument } from "./written-document";
import type { FileKind, StudioFile } from "./types";

export type { FileKind } from "./types";

export function toFileKind(file: StudioFile): FileKind {
  if (!isWrittenDocument(file)) return "diagram";
  return file.type === "markdown" ? readNoteKind(file.text) : file.type;
}
