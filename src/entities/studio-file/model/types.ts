import type { ClassDiagram } from "@/entities/class-diagram/@x/studio-file";
import type { ErDiagram } from "@/entities/er-diagram/@x/studio-file";
import type { FlowchartDiagram } from "@/entities/flowchart/@x/studio-file";
import type { SequenceDiagram } from "@/entities/sequence/@x/studio-file";
import type { StateDiagram } from "@/entities/state-diagram/@x/studio-file";
import type { WrittenDocument } from "./written-document";

export { isWrittenDocument } from "./written-document";

export type FileKind = "chat" | "diagram" | "diff" | "html" | "kanban" | "note" | "table";

export type TextDiagram = ClassDiagram | ErDiagram | StateDiagram;

export type StudioFile = FlowchartDiagram | SequenceDiagram | TextDiagram | WrittenDocument;

export type StudioFileSummary = {
  readonly id: string;
  readonly kind: FileKind;
  readonly title: string;
  readonly updatedAt: string;
};
