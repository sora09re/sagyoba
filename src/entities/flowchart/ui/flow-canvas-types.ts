import type { FlowCanvasEdge } from "./flow-edge";
import type { FlowGroupAnchorNode } from "./flow-group-anchor";
import type { FlowCanvasNode } from "./flow-node";

export type FlowCanvasElement = FlowCanvasNode | FlowGroupAnchorNode;
export type { FlowCanvasEdge, FlowCanvasNode };

/** まとめて削除するノードと矢印。 */
export type RemoveCanvasElementsInput = {
  readonly edgeIds: readonly string[];
  readonly nodeIds: readonly string[];
};
