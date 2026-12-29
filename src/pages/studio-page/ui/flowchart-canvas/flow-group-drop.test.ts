import { describe, expect, it } from "vite-plus/test";
import type { FlowchartDiagram } from "@/entities/flowchart";
import {
  findCarriedGroupIds,
  toDragPreviewDiagram,
  toFlowGroupDrop,
  toFlowGroupDropHint,
} from "./flow-group-drop";
import { toGroupBoundsList, type FlowGroupBounds } from "./flow-group-layout";

const toNode = (id: string, groupId?: string) => ({
  ...(groupId === undefined ? {} : { groupId }),
  id,
  label: id,
  order: 1,
  position: { x: 0, y: 0 },
  shape: "process" as const,
});

const diagram: FlowchartDiagram = {
  createdAt: "2026-07-05T00:00:00.000Z",
  direction: "TB",
  edges: [],
  groups: [
    { id: "outer", label: "Outer", order: 1 },
    { id: "inner", label: "Inner", order: 2, parentGroupId: "outer" },
    { id: "other", label: "Other", order: 3 },
  ],
  id: "diagram-1",
  nodes: [
    toNode("a", "outer"),
    toNode("b", "inner"),
    toNode("c", "inner"),
    toNode("d", "other"),
    toNode("e"),
  ],
  title: "Diagram",
  type: "flowchart",
  updatedAt: "2026-07-05T00:00:00.000Z",
};

const boundsList: FlowGroupBounds[] = [
  { groupId: "outer", height: 400, width: 400, x: 0, y: 0 },
  { groupId: "inner", height: 100, width: 100, x: 200, y: 200 },
  { groupId: "other", height: 100, width: 100, x: 600, y: 0 },
];

const drop = (draggedNodeIds: string[], point: { x: number; y: number }) =>
  toFlowGroupDrop({ boundsList, diagram, draggedNodeIds, point });
const hint = (draggedNodeIds: string[], point: { x: number; y: number }) =>
  toFlowGroupDropHint(diagram, drop(draggedNodeIds, point));

describe("flow group drop", () => {
  it("puts an ungrouped node into the innermost group at the drop point", () => {
    const result = drop(["e"], { x: 250, y: 250 });

    expect(result.targetGroupId).toBe("inner");
    expect([...result.nextGroupIdByNodeId]).toEqual([["e", "inner"]]);
    expect(hint(["e"], { x: 250, y: 250 })).toEqual({ groupLabel: "Inner" });
  });

  it.each([
    { id: "a", place: "far outside", point: { x: 900, y: 900 } },
    { id: "a", place: "inside another group", point: { x: 650, y: 50 } },
    { id: "b", place: "in the parent group", point: { x: 50, y: 50 } },
    { id: "d", place: "as the only node", point: { x: 900, y: 900 } },
  ])("never takes a node out of its group by dragging ($id, $place)", ({ id, point }) => {
    expect(drop([id], point).nextGroupIdByNodeId.size).toBe(0);
    expect(hint([id], point)).toBeUndefined();
  });

  it("moves only the ungrouped nodes of a selection into a group", () => {
    const result = drop(["a", "e"], { x: 650, y: 50 });

    expect(Object.fromEntries(result.nextGroupIdByNodeId)).toEqual({ e: "other" });
  });

  it("keeps a group whose nodes are all dragged together", () => {
    const result = drop(["b", "c", "e"], { x: 250, y: 250 });

    expect(result.targetGroupId).toBe("outer");
    expect([...result.nextGroupIdByNodeId]).toEqual([["e", "outer"]]);
  });

  it("enters a child group of the group the node is in", () => {
    expect(drop(["a"], { x: 250, y: 250 }).nextGroupIdByNodeId.get("a")).toBe("inner");
    expect(hint(["a"], { x: 250, y: 250 })).toEqual({ groupLabel: "Inner" });
  });

  it("carries a parent group only when all nodes of its subtree are dragged", () => {
    expect(findCarriedGroupIds(diagram, ["b", "c"])).toEqual(new Set(["inner"]));
    expect(findCarriedGroupIds(diagram, ["a", "b", "c"])).toEqual(new Set(["outer", "inner"]));
  });
});

describe("flow group drag preview", () => {
  it("grows the group and its parent to follow the dragged node", () => {
    const before = toBoundsByGroupId(diagram);
    const preview = toDragPreviewDiagram(diagram, new Map([["b", { x: 800, y: 600 }]]));
    const after = toBoundsByGroupId(preview);

    expect(after.inner?.width).toBeGreaterThan(Number(before.inner?.width));
    expect(after.outer?.height).toBeGreaterThan(Number(before.outer?.height));
    expect(after.other).toEqual(before.other);
    expect(preview.nodes.find((node) => node.id === "b")?.groupId).toBe("inner");
  });

  it("returns the same diagram when nothing is dragged", () => {
    expect(toDragPreviewDiagram(diagram, new Map())).toBe(diagram);
  });
});

function toBoundsByGroupId(target: FlowchartDiagram): Record<string, FlowGroupBounds | undefined> {
  return Object.fromEntries(toGroupBoundsList(target).map((bounds) => [bounds.groupId, bounds]));
}
