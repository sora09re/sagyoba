import { describe, expect, it } from "vite-plus/test";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import { removeEdge, removeElements, removeNode } from "./flowchart-diagram-removal";

describe("flowchart diagram removal", () => {
  it("removes several nodes and edges in one change", () => {
    const diagram = removeElements(sampleFlowchart, {
      edgeIds: ["edge_1"],
      nodeIds: ["node_3", "node_4"],
    });

    expect(diagram.nodes.map((node) => node.id)).toEqual(["node_1", "node_2"]);
    expect(diagram.edges).toEqual([]);
    expect(removeElements(sampleFlowchart, { nodeIds: ["missing"] })).toBe(sampleFlowchart);
  });

  it("removes a node and connected edges", () => {
    const diagram = removeNode(sampleFlowchart, {
      nodeId: "node_2",
    });

    expect(diagram.nodes.map((node) => node.id)).not.toContain("node_2");
    expect(diagram.edges).toEqual([]);
  });

  it("removes typed endpoint edges connected to a node", () => {
    const diagram = removeNode(
      {
        ...sampleFlowchart,
        edges: [
          {
            id: "edge-accept-to-group",
            from: { id: "node_1", type: "node" },
            label: "",
            order: 1,
            to: { id: "group-1", type: "group" },
            type: "normal-arrow",
          },
        ],
      },
      { nodeId: "node_1" },
    );

    expect(diagram.edges).toEqual([]);
  });

  it("removes an edge by id", () => {
    const diagram = removeEdge(sampleFlowchart, {
      edgeId: "edge_3",
    });

    expect(diagram.edges.map((edge) => edge.id)).toEqual(["edge_1", "edge_2"]);
  });
});
