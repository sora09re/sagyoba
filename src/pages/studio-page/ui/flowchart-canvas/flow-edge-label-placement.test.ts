import { describe, expect, it } from "vite-plus/test";
import type { FlowchartDiagram } from "../../../../entities/flowchart";
import type { FlowCanvasElement } from "./flow-canvas-types";
import { toPlacedCanvasEdges } from "./flow-edge-label-placement";
import { sampleFlowchart } from "./sample-flowchart-fixture";

function node(id: string, x: number, y: number): FlowCanvasElement {
  return {
    data: {
      isEditing: false,
      label: id,
      onBeginEdit: () => {},
      onCancelEdit: () => {},
      onCommitLabel: () => {},
      shape: "process",
    },
    id,
    measured: { height: 40, width: 100 },
    position: { x, y },
    type: "flow-node",
  };
}

/** 2本の線を引き、動かした名前の位置を読む。 */
function placeLabels(ends: readonly (readonly [string, string])[], nodes: FlowCanvasElement[]) {
  const diagram: FlowchartDiagram = {
    ...sampleFlowchart,
    edges: ends.map(([from, to], order) => ({
      from: { id: from, type: "node" },
      id: `edge_${order}`,
      label: "長めの名前の線です",
      order,
      to: { id: to, type: "node" },
      type: "normal-arrow",
    })),
    groups: [],
    nodes: nodes.map(({ id, position }, order) => ({
      id,
      label: id,
      order,
      position,
      shape: "process",
    })),
  };
  const input = {
    diagram,
    onChangeEdgeLabel: () => {},
    onRemoveEdge: () => {},
    selectedElement: undefined,
  };
  return toPlacedCanvasEdges(input, nodes).map((edge) => edge.data?.labelPoint);
}

describe("toPlacedCanvasEdges", () => {
  it("leaves labels in the middle of their lines when nothing overlaps", () => {
    const nodes = [node("a", 0, 0), node("b", 0, 300), node("c", 400, 0), node("d", 400, 300)];
    const points = placeLabels(
      [
        ["a", "b"],
        ["c", "d"],
      ],
      nodes,
    );
    expect(points).toStrictEqual([undefined, undefined]);
  });

  it("slides both labels off the place where two lines cross", () => {
    const nodes = [node("a", 0, 200), node("b", 400, 200), node("c", 200, 0), node("d", 200, 400)];
    const points = placeLabels(
      [
        ["a", "b"],
        ["c", "d"],
      ],
      nodes,
    );
    const crossing = { x: 250, y: 220 };
    // 2本の線の真ん中で交わる所を、どちらの名前も隠さない。
    const distances = points
      .filter((point) => point !== undefined)
      .map(({ x, y }) => Math.hypot(x - crossing.x, y - crossing.y));
    expect(distances).toHaveLength(2);
    expect(Math.min(...distances)).toBeGreaterThan(10);
  });
});
