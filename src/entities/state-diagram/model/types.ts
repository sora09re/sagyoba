import type { TextDiagramPosition } from "../../../shared/lib/geometry";

export type StateDiagram = {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly type: "state";
  readonly stateModel: StateDiagramModel;
};

export type StateDiagramEdit = (diagram: StateDiagram) => StateDiagram;

export type StateDiagramSelection = {
  readonly id: string;
  readonly type: "state" | "transition";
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
  readonly position?: TextDiagramPosition;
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
