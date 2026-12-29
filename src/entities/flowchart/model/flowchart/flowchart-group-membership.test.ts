import { describe, expect, it } from "vite-plus/test";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import {
  moveNodesToGroup,
  removeNodesFromGroup,
  toGroupTreeItems,
} from "./flowchart-group-membership";
import type { FlowchartDiagram } from "../studio-file/types";

const toNode = (id: string, groupId?: string) => ({
  ...(groupId === undefined ? {} : { groupId }),
  id,
  label: id,
  order: 1,
  position: { x: 10, y: 20 },
  shape: "process" as const,
});

const nestedDiagram: FlowchartDiagram = {
  ...sampleFlowchart,
  edges: [],
  groups: [
    { id: "group-1", label: "Parent", order: 1 },
    { id: "group-2", label: "Child", order: 2, parentGroupId: "group-1" },
    { id: "group-3", label: "Grandchild", order: 3, parentGroupId: "group-2" },
  ],
  nodes: [
    toNode("node_1", "group-1"),
    toNode("node_2", "group-2"),
    toNode("node_3", "group-3"),
    toNode("node_4"),
  ],
};

function groupIdOf(diagram: FlowchartDiagram, nodeId: string): string | undefined {
  return diagram.nodes.find((node) => node.id === nodeId)?.groupId;
}

describe("moving nodes between groups", () => {
  it("moves several nodes into one group without changing their positions", () => {
    const diagram = moveNodesToGroup(nestedDiagram, {
      groupId: "group-3",
      nodeIds: ["node_1", "node_4"],
    });

    expect(groupIdOf(diagram, "node_1")).toBe("group-3");
    expect(groupIdOf(diagram, "node_4")).toBe("group-3");
    expect(groupIdOf(diagram, "node_2")).toBe("group-2");
    expect(diagram.nodes.map((node) => node.position)).toEqual(
      nestedDiagram.nodes.map((node) => node.position),
    );
  });

  it("keeps the diagram unchanged for an unknown group or when nothing changes", () => {
    expect(moveNodesToGroup(nestedDiagram, { groupId: "missing", nodeIds: ["node_1"] })).toBe(
      nestedDiagram,
    );
    expect(moveNodesToGroup(nestedDiagram, { groupId: "group-1", nodeIds: ["node_1"] })).toBe(
      nestedDiagram,
    );
  });

  it("removes each node to the parent of its own group", () => {
    const diagram = removeNodesFromGroup(nestedDiagram, {
      nodeIds: ["node_1", "node_2", "node_3", "node_4"],
    });

    expect(groupIdOf(diagram, "node_1")).toBeUndefined();
    expect(groupIdOf(diagram, "node_2")).toBe("group-1");
    expect(groupIdOf(diagram, "node_3")).toBe("group-2");
    expect(groupIdOf(diagram, "node_4")).toBeUndefined();
  });

  it("keeps the diagram unchanged when no selected node is in a group", () => {
    expect(removeNodesFromGroup(nestedDiagram, { nodeIds: ["node_4"] })).toBe(nestedDiagram);
  });
});

describe("group tree items", () => {
  it("lists groups in nesting order with their depth", () => {
    const items = toGroupTreeItems([
      { id: "c", label: "C", order: 3, parentGroupId: "a" },
      { id: "b", label: "B", order: 2 },
      { id: "a", label: "A", order: 1 },
      { id: "d", label: "D", order: 4, parentGroupId: "c" },
    ]);

    expect(items.map((item) => [item.group.id, item.depth])).toEqual([
      ["a", 0],
      ["c", 1],
      ["d", 2],
      ["b", 0],
    ]);
  });

  it("treats a group whose parent is missing as a top-level group", () => {
    const items = toGroupTreeItems([{ id: "x", label: "X", order: 1, parentGroupId: "gone" }]);

    expect(items.map((item) => [item.group.id, item.depth])).toEqual([["x", 0]]);
  });
});
