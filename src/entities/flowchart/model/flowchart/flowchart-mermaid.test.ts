import { describe, expect, it } from "vite-plus/test";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import { flowchartEdgeTypes } from "./flowchart-edge-types";
import { generateFlowchartMermaid } from "./flowchart-mermaid";
import { flowchartNodeShapes } from "./flowchart-shapes";
import type { FlowchartDiagram } from "../studio-file/types";

describe("generateFlowchartMermaid", () => {
  it("outputs a flowchart direction", () => {
    expect(generateFlowchartMermaid({ ...sampleFlowchart, direction: "LR" })).toContain(
      "flowchart LR",
    );
  });

  it("outputs nodes with Mermaid shape metadata", () => {
    expect(generateFlowchartMermaid(sampleFlowchart)).toContain(
      '  node_1@{ shape: rect, label: "応募を受け付ける" }',
    );
    expect(generateFlowchartMermaid(sampleFlowchart)).toContain(
      '  node_2@{ shape: diam, label: "条件を満たすか" }',
    );
  });

  it("outputs normal and dotted arrows with labels", () => {
    const mermaidCode = generateFlowchartMermaid(sampleFlowchart);

    expect(mermaidCode).toContain("  node_1 --> node_2");
    expect(mermaidCode).toContain('  node_2 -->|"Yes"| node_3');
    expect(mermaidCode).toContain('  node_2 -.->|"No"| node_4');
  });

  it("outputs every configured node shape as Mermaid metadata", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      edges: [],
      nodes: flowchartNodeShapes.map((shape, index) => ({
        id: `node_${index + 1}`,
        label: shape.label,
        order: index + 1,
        position: { x: 120, y: 80 + index * 70 },
        shape: shape.id,
      })),
    };
    const mermaidCode = generateFlowchartMermaid(diagram);

    for (const shape of flowchartNodeShapes) {
      expect(mermaidCode).toContain(`shape: ${shape.mermaidShape}`);
    }
  });

  it("outputs every configured edge type as a Mermaid operator", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      edges: flowchartEdgeTypes.map((edgeType, index) => ({
        id: `edge_${index + 1}`,
        from: { id: "node_1", type: "node" },
        label: "",
        order: index + 1,
        to: { id: "node_2", type: "node" },
        type: edgeType.id,
      })),
    };
    const mermaidCode = generateFlowchartMermaid(diagram);

    for (const edgeType of flowchartEdgeTypes) {
      expect(mermaidCode).toContain(`  node_1 ${edgeType.mermaidOperator} node_2`);
    }
  });
});

describe("generateFlowchartMermaid group output", () => {
  it("outputs grouped nodes as a subgraph", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      groups: [{ direction: "LR", id: "screening", label: "Screening", order: 1 }],
      nodes: [
        { ...sampleFlowchart.nodes[0], groupId: "screening" },
        { ...sampleFlowchart.nodes[1], groupId: "screening" },
        sampleFlowchart.nodes[2],
        sampleFlowchart.nodes[3],
      ],
    };

    expect(generateFlowchartMermaid(diagram)).toContain(
      [
        '  subgraph screening["Screening"]',
        "    direction LR",
        '    node_1@{ shape: rect, label: "応募を受け付ける" }',
        '    node_2@{ shape: diam, label: "条件を満たすか" }',
        "  end",
      ].join("\n"),
    );
    expect(generateFlowchartMermaid(diagram)).toContain("  node_1 --> node_2");
  });
});

describe("generateFlowchartMermaid nested group output", () => {
  it("outputs nested groups as nested subgraphs", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      groups: [
        { id: "screening", label: "Screening", order: 1 },
        { id: "interview", label: "Interview", order: 2, parentGroupId: "screening" },
      ],
      nodes: [
        { ...sampleFlowchart.nodes[0], groupId: "interview" },
        ...sampleFlowchart.nodes.slice(1),
      ],
    };

    expect(generateFlowchartMermaid(diagram)).toContain(
      [
        '  subgraph screening["Screening"]',
        '    subgraph interview["Interview"]',
        '      node_1@{ shape: rect, label: "応募を受け付ける" }',
        "    end",
        "  end",
      ].join("\n"),
    );
  });
});

describe("generateFlowchartMermaid group edge output", () => {
  it("outputs edges connected to a group", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      groups: [{ id: "screening", label: "Screening", order: 1 }],
      edges: [
        {
          id: "edge-group-to-node_4",
          from: { id: "screening", type: "group" },
          label: "Done",
          order: 1,
          to: { id: "node_4", type: "node" },
          type: "normal-arrow",
        },
      ],
    };

    expect(generateFlowchartMermaid(diagram)).toContain('  screening -->|"Done"| node_4');
  });
});

describe("generateFlowchartMermaid group edge output", () => {
  it("outputs edges connected between groups", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      groups: [
        { id: "screening", label: "Screening", order: 1 },
        { id: "interview", label: "Interview", order: 2 },
      ],
      edges: [
        {
          id: "edge-group-to-group",
          from: { id: "screening", type: "group" },
          label: "",
          order: 1,
          to: { id: "interview", type: "group" },
          type: "normal-arrow",
        },
      ],
    };

    expect(generateFlowchartMermaid(diagram)).toContain("  screening --> interview");
  });

  it("keeps nodes with an unknown group id at the root", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      groups: [],
      nodes: [{ ...sampleFlowchart.nodes[0], groupId: "removed-group" }],
      edges: [],
    };

    expect(generateFlowchartMermaid(diagram)).toContain(
      '  node_1@{ shape: rect, label: "応募を受け付ける" }',
    );
  });

  it("sorts nodes and edges by order", () => {
    const diagram: FlowchartDiagram = {
      ...sampleFlowchart,
      nodes: [...sampleFlowchart.nodes].toReversed(),
      edges: [...sampleFlowchart.edges].toReversed(),
    };

    expect(generateFlowchartMermaid(diagram)).toBe(generateFlowchartMermaid(sampleFlowchart));
  });
});
