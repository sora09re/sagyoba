import type { Node, ReactFlowInstance } from "@xyflow/react";
import type {
  MindmapDiagram,
  MindmapPlacement,
  MindmapTopic,
} from "../../../../entities/flowchart";
import type { MindmapEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import type { MindmapSelection } from "../../model/studio-tools/element-selection";

type MindmapTopicData = Record<string, unknown> & {
  /** 枝の色。根にはない。 */
  readonly color: string | undefined;
  /** ドラッグ中のトピックを離すと、どこに入るか。 */
  readonly dropSide: MindmapPlacement["side"] | undefined;
  readonly isEditing: boolean;
  readonly onBeginEdit: (topicId: string) => void;
  readonly onCommitLabel: (topicId: string, label: string) => void;
  readonly onEndEdit: () => void;
  /** 枝が伸びていない側。子のあるトピックと根にはない。 */
  readonly openSide: "left" | "right" | undefined;
  readonly topic: MindmapTopic;
};

export type MindmapCanvasNode = Node<MindmapTopicData, "mindmap-topic">;

export type MindmapCanvasInstance = ReactFlowInstance<MindmapCanvasNode>;

/** 図を1回編集する（元に戻す1回分）。編集後の図を返す。 */
export type MindmapCanvasEditor = (edit: MindmapEdit) => Promise<MindmapDiagram | undefined>;

export type MindmapCanvasProps = {
  readonly diagram: MindmapDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: MindmapCanvasEditor;
  readonly onSelect: (selection: MindmapSelection) => void;
  readonly selection: MindmapSelection | undefined;
};
