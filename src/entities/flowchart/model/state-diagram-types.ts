import type { BoxPosition } from "../../../shared/lib/box-geometry";

export type StateDiagram = {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly type: "state";
  readonly stateModel: StateDiagramModel;
};

export type StateDiagramModel = {
  readonly states: readonly StateDiagramState[];
  readonly transitions: readonly StateDiagramTransition[];
};

export type StateDiagramStateKind =
  | "choice"
  | "composite"
  | "end"
  | "fork"
  | "join"
  | "state"
  | "start";

/** 複合状態の中の向き。未指定なら Mermaid の既定（親に合わせる）になる。 */
export type StateDiagramDirection = "BT" | "LR" | "RL" | "TB";

export type StateDiagramState = {
  readonly id: string;
  readonly label: string;
  readonly kind: StateDiagramStateKind;
  /** 複合状態の中の向き。複合状態のときだけ使う。 */
  readonly direction?: StateDiagramDirection;
  readonly parentStateId?: string;
  readonly order: number;
  readonly position?: BoxPosition;
};

export type StateDiagramTransition = {
  readonly id: string;
  readonly fromStateId: string;
  readonly toStateId: string;
  readonly label?: string;
  readonly guard?: string;
  readonly action?: string;
  readonly order: number;
};
