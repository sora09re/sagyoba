import { describe, expect, it } from "vite-plus/test";
import { generateFlowchartMermaid } from "./flowchart-mermaid";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import type { FlowchartDiagram } from "../studio-file/types";

describe("generateFlowchartMermaid C4 output", () => {
  const c4Diagram: FlowchartDiagram = {
    ...sampleFlowchart,
    mode: "c4-container",
    groups: [{ id: "group-1", label: "注文システム", order: 1 }],
    nodes: [
      {
        ...sampleFlowchart.nodes[0],
        description: "商品を注文する人",
        kind: "c4-person",
        label: "顧客",
        shape: "terminal",
      },
      {
        ...sampleFlowchart.nodes[1],
        description: "注文を受け付ける",
        groupId: "group-1",
        kind: "c4-container",
        label: "API",
        shape: "event",
        technology: "Node.js",
      },
      {
        ...sampleFlowchart.nodes[2],
        groupId: "group-1",
        kind: "c4-database",
        label: "注文 DB",
        shape: "database",
        technology: "",
      },
    ],
    edges: [{ ...sampleFlowchart.edges[0], label: "注文を送る", technology: "HTTPS" }],
  };

  it("writes the name, the type with its technology and the description on separate lines", () => {
    const mermaidCode = generateFlowchartMermaid(c4Diagram);

    expect(mermaidCode).toContain(
      'node_1@{ shape: stadium, label: "顧客<br/>[人]<br/>商品を注文する人" }',
    );
    expect(mermaidCode).toContain(
      'node_2@{ shape: rounded, label: "API<br/>[コンテナ: Node.js]<br/>注文を受け付ける" }',
    );
    expect(mermaidCode).toContain('node_3@{ shape: cyl, label: "注文 DB<br/>[コンテナ]" }');
  });

  it("labels the boundary and the edge technology", () => {
    const mermaidCode = generateFlowchartMermaid(c4Diagram);

    expect(mermaidCode).toContain('subgraph group_1["注文システム [ソフトウェアシステム]"]');
    // 技術は説明の次の行に書く（c4model.com の見本の形）。
    expect(mermaidCode).toContain('node_1 -->|"注文を送る<br/>[HTTPS]"| node_2');
  });

  it("colors elements and boundaries with C4 classes", () => {
    const mermaidCode = generateFlowchartMermaid(c4Diagram);

    expect(mermaidCode).toContain("  class group_1 c4Boundary");
    expect(mermaidCode).toContain("  class node_1 c4Person");
    expect(mermaidCode).toContain("  class node_2 c4Container");
    expect(mermaidCode).toContain("  classDef c4Person fill:#08427b,stroke:#073b6f,color:#ffffff");
    expect(mermaidCode).toContain(
      "  classDef c4Container fill:#438dd5,stroke:#3c7fc0,color:#ffffff",
    );
    expect(mermaidCode.match(/classDef c4Database /gu)).toHaveLength(1);
  });

  it("writes the diagram title as front matter", () => {
    const mermaidCode = generateFlowchartMermaid({
      ...c4Diagram,
      title: "コンテナ図: 注文システム",
    });

    expect(mermaidCode.startsWith('---\ntitle: "コンテナ図: 注文システム"\n---\nflowchart ')).toBe(
      true,
    );
  });

  it("marks the C4 stage with a comment that Mermaid ignores", () => {
    expect(generateFlowchartMermaid(c4Diagram)).toContain("\n  %% sagyoba-mode: c4-container\n");
    expect(generateFlowchartMermaid(sampleFlowchart)).not.toContain("sagyoba-mode");
  });
});

describe("generateFlowchartMermaid outside C4", () => {
  it("does not add C4 classes to standard flowcharts", () => {
    const mermaidCode = generateFlowchartMermaid({
      ...sampleFlowchart,
      edges: [{ ...sampleFlowchart.edges[0], technology: "HTTPS" }],
    });

    expect(mermaidCode).not.toContain("classDef");
    expect(mermaidCode.startsWith("flowchart ")).toBe(true);
    expect(mermaidCode).toContain('node_1 -->|"[HTTPS]"| node_2');
  });
});
