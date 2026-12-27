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

type StateDiagramStateKind = "choice" | "composite" | "end" | "fork" | "join" | "state" | "start";

export type StateDiagramDirection = "BT" | "LR" | "RL" | "TB";

export type StateDiagramState = {
  readonly id: string;
  readonly label: string;
  readonly kind: StateDiagramStateKind;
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
