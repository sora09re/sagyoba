import { describe, expect, it } from "vite-plus/test";
import { mergeFlowchartFile } from "./flowchart-file-merge";
import { toFlowchartNodeSize } from "./flowchart-node-geometry";
import { blankFlowchartTemplate } from "./flowchart-template";
import type { FlowchartDiagram, FlowchartNode } from "../studio-file/types";

function toNode(id: string, order: number, x: number, groupId?: string): FlowchartNode {
  return { groupId, id, label: id, order, position: { x, y: 0 }, shape: "process" };
}

type Rect = {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

function isOverlapping(left: Rect, right: Rect): boolean {
  return (
    left.x < right.x + right.width &&
    right.x < left.x + left.width &&
    left.y < right.y + right.height &&
    right.y < left.y + left.height
  );
}

const current: FlowchartDiagram = {
  ...blankFlowchartTemplate,
  direction: "LR",
  edges: [
    {
      from: { id: "a-1", type: "node" },
      id: "edge_7",
      label: "",
      order: 0,
      to: { id: "b", type: "node" },
      type: "normal-arrow",
    },
  ],
  groups: [{ id: "g", label: "g", order: 0 }],
  nodes: [toNode("a-1", 0, 0), toNode("b", 1, 260, "g")],
};

describe("merging a file into the diagram", () => {
  it("places several new boxes without overlapping the others, and keeps the placed ones", () => {
    const newIds = ["n1", "n2", "n3"];
    const imported: FlowchartDiagram = {
      ...current,
      edges: newIds.map((id, order) => ({
        from: { id: "a-1", type: "node" },
        id: `import_edge_${order}`,
        label: "",
        order,
        to: { id: id, type: "node" },
        type: "normal-arrow",
      })),
      nodes: [...current.nodes, ...newIds.map((id, index) => toNode(id, index + 2, 0))],
    };
    const { changes, diagram } = mergeFlowchartFile({ code: "", current, imported });
    const rects = diagram.nodes.map((node) => ({ ...node.position, ...toFlowchartNodeSize(node) }));
    const overlaps = rects.flatMap((left, index) =>
      rects.slice(index + 1).filter((right) => isOverlapping(left, right)),
    );
    expect(overlaps).toEqual([]);
    expect(diagram.nodes.slice(0, 2).map((node) => node.position.x)).toEqual([0, 260]);
    expect(changes).toMatchObject({ added: 6, nodeIds: newIds, removed: 1 });
  });

  it("treats IDs that differ only by the exported form as the same box, and keeps edge IDs", () => {
    const imported: FlowchartDiagram = {
      ...current,
      edges: [
        {
          ...current.edges[0],
          from: { id: "a_1", type: "node" },
          id: "import_edge_0",
          label: "次へ",
        },
      ],
      nodes: [{ ...toNode("a_1", 0, 999), label: "a-1" }, toNode("b", 1, 999, "g")],
    };
    const { changes, diagram } = mergeFlowchartFile({
      code: "  %% layout b 300 10",
      current,
      imported,
    });
    expect(diagram.nodes.map((node) => node.position)).toEqual([
      { x: 0, y: 0 },
      { x: 300, y: 10 },
    ]);
    expect(diagram.edges[0].id).toBe("edge_7");
    expect(changes).toMatchObject({ added: 0, changed: 2, edgeIds: ["edge_7"], nodeIds: ["b"] });
  });
});
