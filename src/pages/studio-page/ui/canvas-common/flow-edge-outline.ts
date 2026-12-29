import { normalizeNodeShape, type NodeShape } from "../../../../entities/flowchart";
import type { FlowEdgeOutline } from "../../../../shared/ui/canvas";

const outlineByShape = new Map<NodeShape, FlowEdgeOutline>([
  ["circle", "ellipse"],
  ["decision", "diamond"],
  ["junction", "ellipse"],
]);

export function toFlowEdgeOutline(shape: unknown): FlowEdgeOutline {
  if (typeof shape !== "string") {
    return "rectangle";
  }

  return outlineByShape.get(normalizeNodeShape(shape)) ?? "rectangle";
}
