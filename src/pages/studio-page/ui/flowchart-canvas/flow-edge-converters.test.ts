import { describe, expect, it } from "vite-plus/test";
import type { FlowchartDiagram } from "../../../../entities/flowchart";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import { toCanvasEdges } from "./flow-edge-converters";

describe("toCanvasEdges", () => {
  it("connects group edges to the group frame like any other edge", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      edges: [
        {
          id: "edge_group_to_node",
          from: { id: "screening", type: "group" },
          label: "",
          order: 1,
          to: { id: "node_4", type: "node" },
          type: "normal-arrow",
        },
      ],
      groups: [{ id: "screening", label: "Screening", order: 1 }],
    };

    expect(toCanvasEdges(toCanvasEdgesInput(diagram))).toMatchObject([
      {
        source: "group_anchor_screening",
        sourceHandle: "source-right",
        target: "node_4",
        targetHandle: "left",
      },
    ]);
  });

  it("connects nodes to each other", () => {
    expect(toCanvasEdges(toCanvasEdgesInput(sampleFlowchart))[0]).toMatchObject({
      source: "node_1",
      sourceHandle: "right",
      target: "node_2",
      targetHandle: "left",
      zIndex: 0,
    });
  });
});

function toCanvasEdgesInput(diagram: FlowchartDiagram): Parameters<typeof toCanvasEdges>[0] {
  return {
    diagram,
    onChangeEdgeLabel: () => {},
    onRemoveEdge: () => {},
    selectedElement: undefined,
  };
}
