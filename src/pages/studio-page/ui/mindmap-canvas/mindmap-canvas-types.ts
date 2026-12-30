import type { Node, ReactFlowInstance } from "@xyflow/react";
import type {
  MindmapDiagram,
  MindmapPlacement,
  MindmapTopic,
} from "../../../../entities/flowchart";
import type { MindmapEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import type { MindmapSelection } from "../../model/studio-tools/element-selection";

type MindmapTopicData = Record<string, unknown> & {
  readonly depth: number;
  readonly dropSide: MindmapPlacement["side"] | undefined;
  readonly isEditing: boolean;
  readonly onBeginEdit: (topicId: string) => void;
  readonly onCommitLabel: (topicId: string, label: string) => void;
  readonly onEndEdit: () => void;
  readonly openSide: "left" | "right" | undefined;
  readonly side: "left" | "right" | undefined;
  readonly textWidth: number;
  readonly topic: MindmapTopic;
};

export type MindmapCanvasNode = Node<MindmapTopicData, "mindmap-topic">;

export type MindmapCanvasInstance = ReactFlowInstance<MindmapCanvasNode>;

export type MindmapCanvasEditor = (edit: MindmapEdit) => Promise<MindmapDiagram | undefined>;

export type MindmapCanvasProps = {
  readonly diagram: MindmapDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: MindmapCanvasEditor;
  readonly onSelect: (selection: MindmapSelection) => void;
  readonly selection: MindmapSelection | undefined;
};
