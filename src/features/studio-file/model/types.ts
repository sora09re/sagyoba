import type { FileKind } from "./file-kind";
import type { FlowchartDiagram, WrittenDocument } from "../../../entities/flowchart";
import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import type { TextDiagram } from "./text-diagram-types";

/** 左の一覧に並ぶファイルの中身。図、ノート（会話を含む）、HTML のどれか。 */
export type StudioFile = FlowchartDiagram | SequenceDiagram | TextDiagram | WrittenDocument;

export type StudioFileSummary = {
  readonly id: string;
  readonly kind: FileKind;
  readonly title: string;
  readonly updatedAt: string;
};
