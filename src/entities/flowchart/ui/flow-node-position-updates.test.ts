import { describe, expect, it } from "vite-plus/test";
import type { FlowCanvasElement } from "./flow-canvas-types";
import { toNodePositionUpdates } from "./flow-node-position-updates";

const nodes: FlowCanvasElement[] = [
  {
    id: "node-1",
    data: {
      isEditing: false,
      label: "Node 1",
      onBeginEdit: () => {},
      onCancelEdit: () => {},
      onCommitLabel: () => {},
      shape: "process",
    },
    position: { x: 10, y: 20 },
    type: "flow-node",
  },
  {
    id: "node-2",
    data: {
      isEditing: false,
      label: "Node 2",
      onBeginEdit: () => {},
      onCancelEdit: () => {},
      onCommitLabel: () => {},
      shape: "process",
    },
    position: { x: 100, y: 200 },
    type: "flow-node",
  },
];

describe("flow node position updates", () => {
  it("updates the group of the reassigned nodes only", () => {
    expect(
      toNodePositionUpdates(nodes, {
        nextGroupIdByNodeId: new Map([["node-2", "group-1"]]),
        targetGroupId: "group-1",
      }),
    ).toEqual([
      { groupId: undefined, nodeId: "node-1", x: 10, y: 20 },
      { groupId: "group-1", nodeId: "node-2", x: 100, y: 200 },
    ]);
  });

  it("keeps every group when the drop keeps groups", () => {
    expect(
      toNodePositionUpdates(nodes, { nextGroupIdByNodeId: new Map(), targetGroupId: undefined }),
    ).toEqual([
      { groupId: undefined, nodeId: "node-1", x: 10, y: 20 },
      { groupId: undefined, nodeId: "node-2", x: 100, y: 200 },
    ]);
  });
});
