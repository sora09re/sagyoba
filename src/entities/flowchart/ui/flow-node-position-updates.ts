import type { NodePositionUpdate } from "../model/types";
import type { FlowCanvasElement } from "./flow-canvas-types";
import type { FlowGroupDrop } from "./flow-group-drop";

export function toNodePositionUpdates(
  nodes: readonly FlowCanvasElement[],
  groupDrop: FlowGroupDrop,
): NodePositionUpdate[] {
  const updateByNodeId = new Map<string, NodePositionUpdate>();

  for (const node of nodes) {
    if (node.type !== "flow-node") {
      continue;
    }

    updateByNodeId.set(node.id, {
      groupId: groupDrop.nextGroupIdByNodeId.get(node.id),
      nodeId: node.id,
      x: node.position.x,
      y: node.position.y,
    });
  }

  return Array.from(updateByNodeId.values());
}
