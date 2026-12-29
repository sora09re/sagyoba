import { describe, expect, it } from "vite-plus/test";
import { writeFlowchartFileText } from "./flowchart-file-text";
import { blankFlowchartTemplate } from "./flowchart-template";
import type { FlowchartDiagram, FlowchartEdge, FlowchartNode } from "../studio-file/types";

function toNode(id: string, order: number): FlowchartNode {
  return { id, label: id, order, position: { x: 0, y: 0 }, shape: "process" };
}

function toEdge(id: string, from: string, to: string, order: number): FlowchartEdge {
  return {
    from: { id: from, type: "node" },
    id,
    label: "",
    order,
    to: { id: to, type: "node" },
    type: "normal-arrow",
  };
}

const edges = [toEdge("ab", "a", "b", 0), toEdge("bc", "b", "c", 1), toEdge("ca", "c", "a", 2)];
const diagram: FlowchartDiagram = {
  ...blankFlowchartTemplate,
  edges,
  groups: [],
  nodes: [toNode("a", 0), toNode("b", 1), toNode("c", 2)],
};

function writeLines(next: FlowchartDiagram, previousText: string): readonly string[] {
  return writeFlowchartFileText(next, previousText, edges).split("\n");
}

function toStyles(text: string): readonly string[] {
  return text.split("\n").filter((line) => line.includes("style "));
}

describe("writing a diagram over a file", () => {
  it("makes linkStyle follow its edge when edges are removed, reordered, or added", () => {
    const text = [
      "  linkStyle default stroke:#999",
      "  linkStyle 1 stroke:red",
      "  linkStyle 0, 2 stroke:blue,stroke-width:2px",
      "  linkStyle 0 color:green",
    ].join("\n");
    const next = {
      ...diagram,
      edges: [toEdge("new", "a", "c", 0), { ...edges[2], order: 1 }, { ...edges[1], order: 5 }],
    };
    expect(writeLines(next, text).filter((line) => line.includes("linkStyle"))).toEqual([
      "  linkStyle default stroke:#999",
      "  linkStyle 2 stroke:red",
      "  linkStyle 1 stroke:blue,stroke-width:2px",
    ]);
  });

  it("keeps click lines of the boxes that remain", () => {
    const text = [
      '  click a "https://example.com/?x=1" "開く" _blank',
      "  click gone callback",
      '  click b href "https://example.com"',
    ].join("\n");
    expect(writeLines(diagram, text).filter((line) => line.includes("click"))).toEqual([
      '  click a "https://example.com/?x=1" "開く" _blank',
      '  click b href "https://example.com"',
    ]);
  });

  it("keeps inline classes as class lines, without reading labels as classes", () => {
    const text = [
      '  a["x:::y"]:::hot --> b((b)):::cold',
      "  c@{ shape: rounded }:::hot",
      "  a-->b[b]:::near",
      "  gone:::hot",
    ].join("\n");
    expect(writeLines(diagram, text).filter((line) => /^\s*class /u.test(line))).toEqual([
      "  class a hot",
      "  class b cold",
      "  class c hot",
      "  class b near",
    ]);
  });

  it("keeps accessibility text, including the form that spans lines", () => {
    const text =
      "flowchart TB\n  accTitle: 注文\n  accDescr {\n    1行目\n    2行目\n  }\n  a --> b";
    const written = writeLines(diagram, text).join("\n");
    expect(written).toContain("  accTitle: 注文\n  accDescr {\n    1行目\n    2行目\n  }");
  });

  it("keeps links and line styles of C4 diagrams, but not the classes it writes itself", () => {
    const text = "  linkStyle 2 stroke:red\n  click a callback\n  classDef c4Person fill:#000";
    const lines = writeLines({ ...diagram, mode: "c4-container" }, text);
    expect(lines).toContain("  linkStyle 2 stroke:red");
    expect(lines).toContain("  click a callback");
    expect(lines).not.toContain("  classDef c4Person fill:#000");
  });

  it("writes chosen colors after the kept styles, and removes them when the color is cleared", () => {
    const [a, ...rest] = diagram.nodes;
    const colored: FlowchartDiagram = { ...diagram, nodes: [{ ...a, color: "red" }, ...rest] };
    const palette = "  style a fill:#fecaca,stroke:#dc2626,color:#1f2937";
    const custom = ["  style a fill:#123456", "  style b stroke-width:4px"];

    const once = writeFlowchartFileText(colored, custom.join("\n"), edges);
    expect(toStyles(once)).toEqual([...custom, palette]);
    expect(writeFlowchartFileText(colored, once, edges)).toBe(once);
    expect(toStyles(writeFlowchartFileText(diagram, once, edges))).toEqual(custom);
    expect(writeLines(diagram, `${palette},stroke-width:4px`)).toContain(
      "  style a stroke-width:4px",
    );
    expect(writeLines({ ...colored, mode: "c4-container" }, "")).not.toContain(palette);
  });

  it("does not add the same lines again when written repeatedly", () => {
    const text = "  a:::hot --> b\n  linkStyle 0 stroke:red\n  click a callback";
    const once = writeFlowchartFileText(diagram, text, edges);
    expect(writeFlowchartFileText(diagram, once, edges)).toBe(once);
  });
});
