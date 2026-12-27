import type { Edge, Node } from "@xyflow/react";
import type { StateDiagram, StateDiagramState } from "../../../../entities/state-diagram";
import type { StateDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";

/** 状態のノードと複合状態の枠の両方が受け取る、名前の編集のための操作。 */
export type StateLabelEditing = {
  readonly onBeginEdit: (stateId: string) => void;
  readonly onCancelEdit: () => void;
  readonly onCommitLabel: (stateId: string, label: string) => void;
};

type StateNodeData = Record<string, unknown> &
  StateLabelEditing & {
    readonly isEditing: boolean;
    /** 線を引いている途中で、この状態にはつなげない。 */
    readonly isUnconnectable: boolean;
    readonly kind: StateDiagramState["kind"];
    readonly label: string;
  };

type StateCompositeData = Record<string, unknown> &
  StateLabelEditing & {
    readonly isDropTarget: boolean;
    readonly isEditing: boolean;
    readonly isSelected: boolean;
    readonly isUnconnectable: boolean;
    readonly label: string;
    readonly onSelect: (stateId: string) => void;
  };

export type StateCanvasNode = Node<StateNodeData, "state-node">;
export type StateCompositeNode = Node<StateCompositeData, "state-composite">;
export type StateCanvasElement = StateCanvasNode | StateCompositeNode;

type StateTransitionData = Record<string, unknown> & {
  readonly labelX: number;
  readonly labelY: number;
  /** 図の位置から決めた線の道筋（SVG の path）。 */
  readonly path: string;
  readonly text: string;
  readonly onSelect: (transitionId: string) => void;
};

export type StateTransitionEdge = Edge<StateTransitionData, "state-transition">;

/** キャンバスで主に選んでいるもの（インスペクターに出すもの）。 */
export type StateCanvasSelection =
  | { readonly id: string; readonly type: "state" | "transition" }
  | undefined;

/** 図を1回編集する（元に戻す1回分）。編集後の図を返す。 */
export type StateCanvasEditor = (edit: StateDiagramEdit) => Promise<StateDiagram | undefined>;

export type StateDiagramCanvasProps = {
  readonly diagram: StateDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: StateCanvasEditor;
  readonly onSelect: (selection: NonNullable<StateCanvasSelection>) => void;
  readonly selection: StateCanvasSelection;
};
