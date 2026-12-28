import { StateCompositeFrame } from "./state-composite-node";
import { StateNode } from "./state-node";
import { StateTransitionEdge } from "./state-transition-edge";

export const stateNodeTypes = {
  "state-composite": StateCompositeFrame,
  "state-node": StateNode,
};

export const stateEdgeTypes = {
  "state-transition": StateTransitionEdge,
};
