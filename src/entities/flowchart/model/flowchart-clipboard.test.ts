import { describe, expect, it } from "vite-plus/test";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import { copyFlowchartNodes, pasteFlowchartNodes } from "./flowchart-clipboard";
import { isFlowchartDiagram } from "./flowchart-diagram-validation";

describe("flowchart clipboard", () => {
  it("copies only selected nodes and their internal edges as an independent snapshot", () => {
    const source = structuredClone(sampleFlowchart);
    const fragment = copyFlowchartNodes(source, ["node_2", "node_3", "missing", "node_2"]);
    expect(fragment.nodes.map((node) => node.id)).toEqual(["node_2", "node_3"]);
    expect(fragment.edges.map((edge) => edge.id)).toEqual(["edge_2"]);
    expect(fragment.nodes[0]).not.toBe(source.nodes[1]);
    expect(fragment.nodes[0].position).not.toBe(source.nodes[1].position);
    expect(fragment.edges[0]).not.toBe(source.edges[1]);
  });

  it("pastes unique nodes and remaps both edge endpoint formats, preserving labels and geometry", () => {
    const fragment = copyFlowchartNodes(sampleFlowchart, ["node_2", "node_3"]);
    const next = pasteFlowchartNodes(sampleFlowchart, fragment);
    const nodes = next.nodes.slice(4);
    expect(nodes).toHaveLength(2);
    expect(nodes[0]).toMatchObject({
      label: "条件を満たすか",
      shape: "decision",
      position: { x: 152, y: 232 },
      order: 5,
    });
    expect(nodes[1].position).toEqual({ x: 72, y: 352 });
    expect(next.edges[3]).toMatchObject({
      label: "Yes",
      type: "normal-arrow",
      from: { id: nodes[0].id, type: "node" },
      to: { id: nodes[1].id, type: "node" },
    });
    const twice = pasteFlowchartNodes(next, fragment, { x: 64, y: 64 });
    expect(new Set(twice.nodes.map((node) => node.id)).size).toBe(8);
    expect(new Set(twice.edges.map((edge) => edge.id)).size).toBe(5);
    expect(sampleFlowchart.nodes).toHaveLength(4);
    expect(isFlowchartDiagram(twice)).toBe(true);
  });

  it("retains valid groups only when pasting back into the original diagram", () => {
    const source = {
      ...sampleFlowchart,
      groups: [{ id: "group", label: "Group", order: 1 }],
      nodes: sampleFlowchart.nodes.map((node) => ({ ...node, groupId: "group" })),
    };
    const fragment = copyFlowchartNodes(source, ["node_1"]);
    expect(pasteFlowchartNodes(source, fragment).nodes.at(-1)?.groupId).toBe("group");
    expect(
      pasteFlowchartNodes({ ...source, id: "other" }, fragment).nodes.at(-1)?.groupId,
    ).toBeUndefined();
    expect(
      pasteFlowchartNodes({ ...source, groups: [] }, fragment).nodes.at(-1)?.groupId,
    ).toBeUndefined();
  });

  it("ignores group endpoints and empty selections", () => {
    const source = {
      ...sampleFlowchart,
      edges: [{ ...sampleFlowchart.edges[0], from: { id: "node_1", type: "group" as const } }],
    };
    expect(copyFlowchartNodes(source, ["node_1", "node_2"]).edges).toHaveLength(0);
    expect(pasteFlowchartNodes(source, copyFlowchartNodes(source, []))).toBe(source);
  });
});
