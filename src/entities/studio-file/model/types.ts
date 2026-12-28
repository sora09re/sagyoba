import type { ClassDiagram } from "../../class-diagram/@x/studio-file";
import type { ErDiagram } from "../../er-diagram/@x/studio-file";
import type { FlowchartDiagram } from "../../flowchart/@x/studio-file";
import type { SequenceDiagram } from "../../sequence/@x/studio-file";
import type { StateDiagram } from "../../state-diagram/@x/studio-file";
import type { WrittenDocument } from "./markdown-types";

export { isWrittenDocument } from "./markdown-types";

export type FileKind = "chat" | "diagram" | "diff" | "html" | "kanban" | "note" | "table";

export type TextDiagram = ClassDiagram | ErDiagram | StateDiagram;

export type StudioFile = FlowchartDiagram | SequenceDiagram | TextDiagram | WrittenDocument;

export type StudioFileSummary = {
  readonly id: string;
  readonly kind: FileKind;
  readonly title: string;
  readonly updatedAt: string;
};
