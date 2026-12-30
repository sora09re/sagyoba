import { describe, expect, it } from "vite-plus/test";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import { removeDisallowedGroups } from "./flowchart-group-mode";
import {
  assignNodeToGroup,
  changeGroupDirection,
  assignGroupToGroup,
  deleteGroup,
  findCommonParentGroupId,
  groupNodes,
  isDescendantGroup,
  renameGroup,
  ungroup,
} from "./flowchart-group";
import type { FlowchartDiagram } from "./types";

describe("flowchart group ancestry", () => {
  it("uses the same ancestry check for nested parent choices and parent assignment", () => {
    const groups = [
      { id: "root", label: "Root", order: 1 },
      { id: "child", label: "Child", order: 2, parentGroupId: "root" },
      { id: "leaf", label: "Leaf", order: 3, parentGroupId: "child" },
    ];
    const diagram = { ...sampleFlowchart, groups };

    expect(isDescendantGroup(groups, "leaf", "root")).toBe(true);
    expect(isDescendantGroup(groups, "root", "leaf")).toBe(false);
    expect(isDescendantGroup(groups, "missing", "root")).toBe(false);
    expect(assignGroupToGroup(diagram, { groupId: "root", parentGroupId: "leaf" })).toBe(diagram);
  });
});

describe("flowchart groups", () => {
  it("renames a group by id", () => {
    const diagram = renameGroup(
      {
        ...sampleFlowchart,
        groups: [{ id: "group-1", label: "Draft", order: 1 }],
      },
      { groupId: "group-1", label: "Screening" },
    );

    expect(diagram.groups?.[0]?.label).toBe("Screening");
  });

  it("changes a group direction by id", () => {
    const diagram = changeGroupDirection(
      {
        ...sampleFlowchart,
        groups: [{ id: "group-1", label: "Screening", order: 1 }],
      },
      { direction: "LR", groupId: "group-1" },
    );

    expect(diagram.groups?.[0]?.direction).toBe("LR");
  });

  it("assigns a group to a parent group", () => {
    const diagram = assignGroupToGroup(
      {
        ...sampleFlowchart,
        groups: [
          { id: "group-1", label: "Parent", order: 1 },
          { id: "group-2", label: "Child", order: 2 },
        ],
      },
      { groupId: "group-2", parentGroupId: "group-1" },
    );

    expect(diagram.groups?.[1]?.parentGroupId).toBe("group-1");
  });

  it("keeps a group unchanged when parent assignment would create a cycle", () => {
    const diagram = {
      ...sampleFlowchart,
      groups: [
        { id: "group-1", label: "Parent", order: 1 },
        { id: "group-2", label: "Child", order: 2, parentGroupId: "group-1" },
      ],
    };

    expect(assignGroupToGroup(diagram, { groupId: "group-1", parentGroupId: "group-2" })).toBe(
      diagram,
    );
  });

  it("assigns a node to a group", () => {
    const diagram = assignNodeToGroup(
      {
        ...sampleFlowchart,
        groups: [{ id: "group-1", label: "Screening", order: 1 }],
      },
      { groupId: "group-1", nodeId: "node_1" },
    );

    expect(diagram.nodes[0].groupId).toBe("group-1");
  });

  it("changes only the given node when assigning it to a group", () => {
    const diagram = {
      ...sampleFlowchart,
      groups: [{ id: "group_1", label: "受付", order: 1 }],
    };
    const [target, ...others] = diagram.nodes;

    expect(assignNodeToGroup(diagram, { groupId: "group_1", nodeId: target.id })).toEqual({
      ...diagram,
      nodes: [{ ...target, groupId: "group_1" }, ...others],
    });
    expect(assignNodeToGroup(diagram, { groupId: "group_1", nodeId: "missing" })).toEqual(diagram);
  });

  it("keeps a node unchanged when assigning it to an unknown group", () => {
    expect(
      assignNodeToGroup(sampleFlowchart, {
        groupId: "missing-group",
        nodeId: "node_1",
      }),
    ).toBe(sampleFlowchart);
  });
});

const nestedDiagram: FlowchartDiagram = {
  ...sampleFlowchart,
  edges: [
    {
      id: "edge-group-to-node_4",
      from: { id: "group-2", type: "group" },
      label: "",
      order: 1,
      to: { id: "node_4", type: "node" },
      type: "normal-arrow",
    },
    {
      id: "edge-node_2-to-node_4",
      from: { id: "node_2", type: "node" },
      label: "",
      order: 2,
      to: { id: "node_4", type: "node" },
      type: "normal-arrow",
    },
  ],
  groups: [
    { id: "group-1", label: "Parent", order: 1 },
    { id: "group-2", label: "Child", order: 2, parentGroupId: "group-1", direction: "LR" },
    { id: "group-3", label: "Grandchild", order: 3, parentGroupId: "group-2" },
  ],
  nodes: sampleFlowchart.nodes.map((node) => {
    if (node.id === "node_1") return { ...node, groupId: "group-1" };
    if (node.id === "node_2") return { ...node, groupId: "group-2" };
    if (node.id === "node_3") return { ...node, groupId: "group-3" };
    return node;
  }),
};

function groupIdOf(diagram: FlowchartDiagram, nodeId: string): string | undefined {
  return diagram.nodes.find((node) => node.id === nodeId)?.groupId;
}

describe("grouping selected nodes", () => {
  it("creates a root group with the next id and order for ungrouped nodes", () => {
    const diagram = groupNodes(
      { ...sampleFlowchart, groups: [{ id: "group-1", label: "Existing", order: 1 }] },
      { nodeIds: ["node_1", "node_2"] },
    );

    expect(diagram.groups?.at(-1)).toEqual({ id: "group_2", label: "新しいグループ", order: 2 });
    expect(groupIdOf(diagram, "node_1")).toBe("group_2");
    expect(groupIdOf(diagram, "node_2")).toBe("group_2");
    expect(groupIdOf(diagram, "node_3")).toBeUndefined();
  });

  it("creates a group from a single node", () => {
    const diagram = groupNodes(sampleFlowchart, { nodeIds: ["node_1"] });

    expect(diagram.groups).toHaveLength(1);
    expect(groupIdOf(diagram, "node_1")).toBe(diagram.groups?.[0]?.id);
  });

  it("nests the new group in the group that holds every selected node", () => {
    const source = assignNodeToGroup(nestedDiagram, { groupId: "group-2", nodeId: "node_4" });
    const diagram = groupNodes(source, { nodeIds: ["node_2", "node_4"] });

    expect(diagram.groups?.at(-1)).toEqual({
      id: "group_4",
      label: "新しいグループ",
      order: 4,
      parentGroupId: "group-2",
    });
  });

  it("uses the innermost common ancestor when nodes are in nested groups", () => {
    const diagram = groupNodes(nestedDiagram, { nodeIds: ["node_1", "node_3"] });

    expect(diagram.groups?.at(-1)?.parentGroupId).toBe("group-1");
  });

  it("creates a root group when a selected node is at the root", () => {
    const diagram = groupNodes(nestedDiagram, { nodeIds: ["node_2", "node_4"] });

    expect(diagram.groups?.at(-1)?.parentGroupId).toBeUndefined();
  });

  it("keeps the diagram unchanged when no known node is selected", () => {
    expect(groupNodes(sampleFlowchart, { nodeIds: ["missing"] })).toBe(sampleFlowchart);
  });

  it("finds no common parent for an empty selection", () => {
    expect(findCommonParentGroupId([], [])).toBeUndefined();
  });
});

describe("ungrouping", () => {
  it("moves nodes and child groups up to the parent group", () => {
    const diagram = ungroup(nestedDiagram, { groupId: "group-2" });

    expect(diagram.groups?.map((group) => group.id)).toEqual(["group-1", "group-3"]);
    expect(diagram.groups?.[1]?.parentGroupId).toBe("group-1");
    expect(groupIdOf(diagram, "node_2")).toBe("group-1");
    expect(groupIdOf(diagram, "node_3")).toBe("group-3");
    expect(diagram.nodes).toHaveLength(nestedDiagram.nodes.length);
  });

  it("moves contents of a root group to the root", () => {
    const diagram = ungroup(nestedDiagram, { groupId: "group-1" });

    expect(groupIdOf(diagram, "node_1")).toBeUndefined();
    expect(diagram.groups?.find((group) => group.id === "group-2")).not.toHaveProperty(
      "parentGroupId",
    );
  });

  it("removes edges connected to the ungrouped group only", () => {
    const diagram = ungroup(nestedDiagram, { groupId: "group-2" });

    expect(diagram.edges.map((edge) => edge.id)).toEqual(["edge-node_2-to-node_4"]);
  });

  it("keeps a diagram unchanged when ungrouping an unknown group", () => {
    expect(ungroup(sampleFlowchart, { groupId: "missing-group" })).toBe(sampleFlowchart);
  });
});

describe("deleting a group", () => {
  it("deletes the group with its nodes, descendant groups and their edges", () => {
    const diagram = deleteGroup(nestedDiagram, { groupId: "group-2" });

    expect(diagram.groups?.map((group) => group.id)).toEqual(["group-1"]);
    expect(diagram.nodes.map((node) => node.id)).not.toContain("node_2");
    expect(diagram.nodes.map((node) => node.id)).not.toContain("node_3");
    expect(diagram.nodes.map((node) => node.id)).toContain("node_1");
    expect(diagram.edges).toEqual([]);
  });

  it("keeps a diagram unchanged when deleting an unknown group", () => {
    expect(deleteGroup(sampleFlowchart, { groupId: "missing-group" })).toBe(sampleFlowchart);
  });
});

describe("groups in the C4 system context diagram", () => {
  const contextDiagram = { ...sampleFlowchart, mode: "c4-context" as const };

  it("does not make a group", () => {
    expect(groupNodes(contextDiagram, { nodeIds: ["node_1"] })).toBe(contextDiagram);
  });

  it("removes groups and group endpoints from a stored diagram", () => {
    const stored = {
      ...contextDiagram,
      groups: [{ id: "group_1", label: "サンプル株式会社", order: 1 }],
      nodes: contextDiagram.nodes.map((node) => ({ ...node, groupId: "group_1" })),
      edges: [
        ...contextDiagram.edges,
        {
          ...contextDiagram.edges[0],
          from: { id: "group_1", type: "group" as const },
          id: "edge_group",
        },
      ],
    };
    const cleaned = removeDisallowedGroups(stored);

    expect(cleaned.groups).toEqual([]);
    expect(cleaned.nodes.every((node) => !("groupId" in node))).toBe(true);
    expect(cleaned.edges).toEqual(contextDiagram.edges);
  });

  it("keeps groups in other modes", () => {
    const containerDiagram = groupNodes(
      { ...sampleFlowchart, mode: "c4-container" },
      { nodeIds: ["node_1"] },
    );

    expect(removeDisallowedGroups(containerDiagram)).toBe(containerDiagram);
  });
});
