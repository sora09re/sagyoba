import type { FileKind } from "./file-kind";
import type { WrittenDocument } from "./markdown-types";
import type { TextDiagram } from "./text-diagram-types";

export { isWrittenDocument, type WrittenDocument } from "./markdown-types";

export type FlowchartDirection = "TB" | "LR" | "BT" | "RL";
export type FlowchartMode =
  | "c4-component"
  | "c4-container"
  | "c4-context"
  | "c4-deployment"
  | "c4-landscape"
  | "dfd"
  | "standard";
/** C4 の各図のモード。要素の種類・枠・矢印の技術を持つ。 */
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

/** 箱に選べる色。C4 のモードでは、色が要素の種類を表すので使わない。 */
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

export type SequenceArrowType =
  | "async"
  | "bidirectional-dotted-arrow"
  | "bidirectional-solid-arrow"
  | "dotted-cross"
  | "dotted-line"
  | "dotted-open-arrow"
  | "reply"
  | "solid-cross"
  | "solid-line"
  | "solid-open-arrow"
  | "sync";

export type SequenceParticipantKind =
  | "actor"
  | "boundary"
  | "collections"
  | "control"
  | "database"
  | "entity"
  | "participant"
  | "queue";

export type SequenceExtensionKind =
  | "activation"
  | "alt"
  | "break"
  | "critical"
  | "loop"
  | "note"
  | "opt"
  | "parallel";

export type SequenceNotePlacement = "left-of" | "over" | "right-of";

export type SequenceDiagram = {
  readonly id: string;
  readonly title: string;
  readonly type: "sequence";
  readonly showSequenceNumbers?: boolean;
  readonly participants: readonly SequenceParticipant[];
  readonly messages: readonly SequenceMessage[];
  readonly extensions?: readonly SequenceExtension[];
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type SequenceParticipant = {
  readonly id: string;
  readonly kind?: SequenceParticipantKind;
  readonly label: string;
  readonly order: number;
};

/**
 * 枠（Loop・Alt など）の中にあるものが、どの枠のどの区切りに入っているか。
 * sectionId がないときは、枠の最初の区切り（条件の欄のすぐ下）に入る。
 */
export type SequenceFragmentMembership = {
  readonly parentId?: string;
  readonly sectionId?: string;
};

export type SequenceMessage = SequenceFragmentMembership & {
  readonly id: string;
  readonly fromParticipantId: string;
  readonly label: string;
  readonly order: number;
  readonly toParticipantId: string;
  readonly type: SequenceArrowType;
};

/** Alt の else、Par の and、Critical の option で分けた、2つ目以降の区切り。 */
export type SequenceFragmentBranch = {
  readonly id: string;
  readonly label: string;
};

export type SequenceExtension = SequenceFragmentMembership & {
  readonly id: string;
  readonly kind: SequenceExtensionKind;
  readonly order: number;
  readonly label: string;
  readonly participantId: string;
  readonly secondParticipantId?: string;
  readonly branches?: readonly SequenceFragmentBranch[];
  readonly notePlacement?: SequenceNotePlacement;
};

/** 左の一覧に並ぶファイルの中身。図、ノート（会話を含む）、HTML のどれか。 */
export type StudioFile = FlowchartDiagram | SequenceDiagram | TextDiagram | WrittenDocument;

export type StudioFileSummary = {
  readonly id: string;
  readonly kind: FileKind;
  readonly title: string;
  readonly updatedAt: string;
};

export type FlowchartNode = {
  readonly id: string;
  /** 選んだ色。ないときはテーマの色で描く。C4 のモードでは使わない。 */
  readonly color?: FlowchartNodeColor;
  /** C4 の要素の説明。C4 のモードでだけ使う。 */
  readonly description?: string;
  readonly groupId?: string;
  readonly kind?: FlowchartNodeKind;
  readonly label: string;
  /** C4 のコンテナやコンポーネントの技術（例: React）。C4 のモードでだけ使う。 */
  readonly technology?: string;
  readonly shape: NodeShape;
  readonly order: number;
  readonly position: FlowchartPosition;
};

/**
 * C4 のデプロイメント図の枠の種類。
 * - deployment-node: デプロイメントノード（実線の枠）。
 * - group: デプロイメントノードではないまとまり（c4model.com の見本の「Amazon Web Services」「Big Bank」の点線の枠）。
 */
export type FlowchartGroupKind = "deployment-node" | "group";

export type FlowchartGroup = {
  readonly id: string;
  readonly label: string;
  /**
   * C4 のデプロイメント図での枠の種類。デプロイメント図でだけ使い、無いときはデプロイメントノード。
   * グループのときだけ "group" を持つ。
   */
  readonly kind?: "group";
  /** デプロイメントノードの技術（例: Docker）。C4 のデプロイメント図のデプロイメントノードでだけ使う。 */
  readonly technology?: string;
  /**
   * デプロイメントノードの台数（インスタンスの数。例: 「4」「1..10」）。c4model.com の見本の「x4」「x1..10」の
   * 「x」より後ろ。C4 のデプロイメント図のデプロイメントノードでだけ使う。
   */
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

/** 手で曲げた線の、真ん中の位置。両端の箱の中心を結ぶ線の長さを 1 とした割合で持つ。 */
export type FlowchartEdgeBend = {
  /** 接続元から接続先へ進んだ量。0.5 が中間。 */
  readonly along: number;
  /** 横へ離れる量。正は、進む向きの右側。 */
  readonly across: number;
};

export type FlowchartEdge = {
  readonly id: string;
  readonly from: FlowchartEdgeEndpoint;
  readonly to: FlowchartEdgeEndpoint;
  readonly label: string;
  /** C4 の矢印の技術（例: HTTPS）。C4 のモードでだけ使う。 */
  readonly technology?: string;
  /** 手で曲げた形。なければ、線の形は自動で決める。 */
  readonly bend?: FlowchartEdgeBend;
  readonly type: EdgeType;
  readonly order: number;
};

export type {
  ClassDiagramClass,
  ClassDiagramMember,
  ClassDiagramModel,
  ClassDiagramRelation,
  ClassDiagramRelationType,
  ErDiagramAttribute,
  ErDiagramCardinality,
  ErDiagramEntity,
  ErDiagramModel,
  ErDiagramRelationship,
  StateDiagramDirection,
  StateDiagramModel,
  StateDiagramState,
  StateDiagramStateKind,
  StateDiagramTransition,
  TextDiagram,
  TextDiagramPosition,
  TextDiagramType,
} from "./text-diagram-types";
