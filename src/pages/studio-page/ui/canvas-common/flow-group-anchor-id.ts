import type { FlowchartEdgeEndpoint } from "../../../../entities/flowchart";

const groupAnchorIdPrefix = "group_anchor_";

export function toFlowGroupAnchorId(groupId: string): string {
  return `${groupAnchorIdPrefix}${groupId}`;
}

export function toFlowchartEndpointFromCanvasId(canvasId: string): FlowchartEdgeEndpoint {
  if (canvasId.startsWith(groupAnchorIdPrefix)) {
    return {
      id: canvasId.slice(groupAnchorIdPrefix.length),
      type: "group",
    };
  }

  return { id: canvasId, type: "node" };
}

export function toCanvasNodeIdFromFlowchartEndpoint(endpoint: FlowchartEdgeEndpoint): string {
  return endpoint.type === "group" ? toFlowGroupAnchorId(endpoint.id) : endpoint.id;
}
