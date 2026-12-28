import { describe, expect, it } from "vite-plus/test";
import { importFlowchartMermaid } from "./flowchart-import";
import { generateFlowchartMermaid } from "./flowchart-mermaid";
import { flowchartNodeColors } from "./flowchart-node-colors";
import { flowchartNodeShapes } from "./flowchart-shapes";
import { flowchartEdgeTypes } from "./flowchart-edge-types";
import { isFlowchartDiagram } from "./flowchart-diagram-validation";
import type { FlowchartDiagram } from "./types";

describe("Mermaid flowchart import", () => {
  it("imports chains, labels, implicit nodes and TD direction", async () => {
    const diagram = await importFlowchartMermaid(
      "flowchart TD\nA[開始] --> B{確認} -->|はい| C\nB -.-> A",
    );
    expect(diagram.direction).toBe("TB");
    expect(diagram.nodes.map(({ id, label, shape }) => ({ id, label, shape }))).toEqual([
      { id: "A", label: "開始", shape: "process" },
      { id: "B", label: "確認", shape: "decision" },
      { id: "C", label: "C", shape: "process" },
    ]);
    expect(diagram.edges.map(({ type, label }) => ({ type, label }))).toEqual([
      { type: "normal-arrow", label: "" },
      { type: "normal-arrow", label: "はい" },
      { type: "dotted-arrow", label: "" },
    ]);
    expect(isFlowchartDiagram(diagram)).toBe(true);
  });

  it("preserves nested groups and group endpoints", async () => {
    const diagram = await importFlowchartMermaid(
      "graph LR\nsubgraph outer[外側]\nsubgraph inner[内側]\ndirection BT\nA[作業]\nend\nB\nend\nouter --> C",
    );
    expect(diagram.groups).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "inner", parentGroupId: "outer", direction: "BT" }),
        expect.objectContaining({ id: "outer", label: "外側" }),
      ]),
    );
    expect(diagram.nodes.find((node) => node.id === "A")?.groupId).toBe("inner");
    expect(diagram.edges[0].from).toEqual({ id: "outer", type: "group" });
    expect(diagram.nodes.map((node) => node.id)).not.toContain("outer");
    expect(isFlowchartDiagram(diagram)).toBe(true);
  });

  it("round trips every supported shape and edge type", async () => {
    const source = [
      "flowchart RL",
      ...flowchartNodeShapes.map(
        (shape, index) => `N${index}@{ shape: ${shape.mermaidShape}, label: "${shape.label}" }`,
      ),
      ...flowchartEdgeTypes.map((edge, index) => `N${index} ${edge.mermaidOperator} N${index + 1}`),
    ].join("\n");
    const diagram = await importFlowchartMermaid(source);
    expect(diagram.nodes.map((node) => node.shape)).toEqual(
      flowchartNodeShapes.map((shape) => shape.id),
    );
    expect(diagram.edges.map((edge) => edge.type)).toEqual(
      flowchartEdgeTypes.map((edge) => edge.id),
    );
    const roundTrip = await importFlowchartMermaid(generateFlowchartMermaid(diagram));
    expect(roundTrip.nodes).toEqual(diagram.nodes);
    expect(roundTrip.edges).toEqual(diagram.edges);
  });

  it("accepts fenced source, comments, HTML labels and frontmatter titles", async () => {
    const diagram = await importFlowchartMermaid(
      '```mermaid\n---\ntitle: Imported\n---\nflowchart TB\n%% comment\nA["Hello<br/>World &amp; friends"]\n```',
    );
    expect(diagram.nodes).toHaveLength(1);
    expect(diagram.nodes[0].label).toBe("Hello\nWorld & friends");
  });

  it("decodes Mermaid character entities", async () => {
    const diagram = await importFlowchartMermaid('flowchart TD\nA["#quot;引用#quot; #9829;"]');
    expect(diagram.nodes[0].label).toBe('"引用" ♥');
    const roundTrip = await importFlowchartMermaid(generateFlowchartMermaid(diagram));
    expect(roundTrip.nodes[0].label).toBe(diagram.nodes[0].label);
  });

  it("rejects empty, invalid, unsupported diagrams and shapes", async () => {
    await expect(importFlowchartMermaid(" ")).rejects.toThrow("入力");
    await expect(importFlowchartMermaid("flowchart TD")).rejects.toThrow("ノード");
    await expect(importFlowchartMermaid("flowchart TD\nA[broken")).rejects.toThrow("Parse error");
    await expect(importFlowchartMermaid("sequenceDiagram\nA->>B: Hello")).rejects.toThrow(
      "flowchart",
    );
    await expect(importFlowchartMermaid("flowchart TD\nA@{ shape: cloud }")).rejects.toThrow(
      "未対応",
    );
  });
});

describe("Mermaid flowchart import with layout lines", () => {
  it("places nodes at their layout lines and lays out only the others automatically", async () => {
    const withoutLayout = await importFlowchartMermaid("flowchart LR\nA --> B\nB --> C");
    const diagram = await importFlowchartMermaid(
      "flowchart LR\n%% layout A 400 40\n  %% layout missing 1 1\nA --> B\nB --> C",
    );

    expect(positionOf(diagram, "A")).toEqual({ x: 400, y: 40 });
    expect(positionOf(diagram, "B")).toEqual(positionOf(withoutLayout, "B"));
    expect(positionOf(diagram, "C")).toEqual(positionOf(withoutLayout, "C"));
    expect(diagram.nodes.map((node) => node.id)).toEqual(["A", "B", "C"]);
  });
});

function positionOf(diagram: FlowchartDiagram, id: string) {
  return diagram.nodes.find((node) => node.id === id)?.position;
}

it("reads a network access diagram of design-atlas as a plain flowchart, with all its text", async () => {
  const diagram = await importFlowchartMermaid(`flowchart LR
  subgraph vpc["VPC [10.0.0.0/16]"]
    api@{ shape: rounded, label: "API<br/>[SG: api]" }
  end
  web[画面] -.->|"TCP 443<br/>[SG: web から]"| api
  class vpc naZone
  class api naEndpoint
  classDef naEndpoint fill:#438dd5`);
  expect(diagram.mode).toBe("standard");
  expect(diagram.groups?.[0]?.label).toBe("VPC [10.0.0.0/16]");
  expect(diagram.nodes.map(({ label }) => label)).toContain("API\n[SG: api]");
  expect(diagram.edges[0]).toMatchObject({
    label: "TCP 443\n[SG: web から]",
    type: "dotted-arrow",
  });
});

describe("Mermaid flowchart node colors", () => {
  it("round trips node colors, and leaves other styles out of the diagram", async () => {
    const nodes = flowchartNodeColors.map((color, index) => ({
      color: color.id,
      id: `N${index}`,
      label: color.label,
      order: index,
      position: { x: 0, y: 0 },
      shape: "process" as const,
    }));
    const plain = await importFlowchartMermaid("flowchart TB\nA --> B\nstyle A fill:#123456");
    expect(plain.nodes.map((node) => node.color)).toEqual([undefined, undefined]);
    const code = generateFlowchartMermaid({ ...plain, edges: [], nodes });
    const diagram = await importFlowchartMermaid(code);
    expect(diagram.nodes.map((node) => node.color)).toEqual(nodes.map((node) => node.color));
    expect(isFlowchartDiagram(diagram)).toBe(true);
    const overridden = await importFlowchartMermaid(`${code}\nstyle N0 fill:#123456`);
    expect(overridden.nodes[0].color).toBeUndefined();
  });
});
