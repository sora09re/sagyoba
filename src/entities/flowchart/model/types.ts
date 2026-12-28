import type { WrittenDocument } from "./markdown-types";
import type { SequenceDiagram } from "./sequence-diagram-types";
import type { TextDiagram } from "./text-diagram-types";

export { isWrittenDocument, type WrittenDocument } from "./markdown-types";

export type FileKind = "chat" | "diagram" | "diff" | "html" | "kanban" | "note" | "table";

export type FlowchartDirection = "TB" | "LR" | "BT" | "RL";
export type FlowchartMode =
  | "c4-component"
  | "c4-container"
  | "c4-context"
  | "c4-deployment"
  | "c4-landscape"
  | "dfd"
  | "standard";
export type C4Mode = Exclude<FlowchartMode, "dfd" | "standard">;
export type FlowchartNodeKind =
  | "c4-component"
  | "c4-container"
  | "c4-database"
  | "c4-external-system"
  | "c4-infrastructure-node"
  | "c4-person"
  | "c4-queue"
  | "c4-system";

export type FlowchartNodeColor =
  | "blue"
  | "gray"
  | "green"
  | "orange"
  | "pink"
  | "purple"
  | "red"
  | "yellow";

export type NodeShape =
  | "asymmetric"
  | "bang"
  | "bolt"
  | "brace"
  | "brace-left"
  | "braces"
  | "card"
  | "circle"
  | "collate"
  | "data"
  | "data-left"
  | "database"
  | "delay"
  | "decision"
  | "document"
  | "documents"
  | "display"
  | "divided-process"
  | "disk-storage"
  | "event"
  | "extract"
  | "flag"
  | "fork"
  | "hexagon"
  | "internal-storage"
  | "junction"
  | "lined-document"
  | "lined-process"
  | "loop-limit"
  | "manual-file"
  | "manual-input"
  | "manual-operation"
  | "multi-process"
  | "process"
  | "stored-data"
  | "subprocess"
  | "terminal";

export type EdgeType =
  | "bidirectional-arrow"
  | "bidirectional-circle"
  | "bidirectional-cross"
  | "circle-arrow"
  | "cross-arrow"
  | "dotted-arrow"
  | "dotted-line"
  | "invisible-line"
  | "normal-arrow"
  | "normal-line"
  | "thick-arrow"
  | "thick-line";

export type FlowchartDiagram = {
  readonly id: string;
  readonly title: string;
  readonly type: "flowchart";
  readonly direction: FlowchartDirection;
  readonly groups?: readonly FlowchartGroup[];
  readonly mode?: FlowchartMode;
  readonly nodes: readonly FlowchartNode[];
  readonly edges: readonly FlowchartEdge[];
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type StudioFile = FlowchartDiagram | SequenceDiagram | TextDiagram | WrittenDocument;

export type StudioFileSummary = {
  readonly id: string;
  readonly kind: FileKind;
  readonly title: string;
  readonly updatedAt: string;
};

export type FlowchartNode = {
  readonly id: string;
  readonly color?: FlowchartNodeColor;
  readonly description?: string;
  readonly groupId?: string;
  readonly kind?: FlowchartNodeKind;
  readonly label: string;
  readonly technology?: string;
  readonly shape: NodeShape;
  readonly order: number;
  readonly position: FlowchartPosition;
};

export type FlowchartGroupKind = "deployment-node" | "group";

export type FlowchartGroup = {
  readonly id: string;
  readonly label: string;
  readonly kind?: "group";
  readonly technology?: string;
  readonly instances?: string;
  readonly direction?: FlowchartDirection;
  readonly order: number;
  readonly parentGroupId?: string;
};

export type FlowchartPosition = {
  readonly x: number;
  readonly y: number;
};

export type FlowchartEdgeEndpoint = {
  readonly id: string;
  readonly type: "group" | "node";
};

export type FlowchartEdgeBend = {
  readonly along: number;
  readonly across: number;
};

export type FlowchartEdge = {
  readonly id: string;
  readonly from: FlowchartEdgeEndpoint;
  readonly to: FlowchartEdgeEndpoint;
  readonly label: string;
  readonly technology?: string;
  readonly bend?: FlowchartEdgeBend;
  readonly type: EdgeType;
  readonly order: number;
};

export type * from "./sequence-diagram-types";
export type * from "./text-diagram-types";
