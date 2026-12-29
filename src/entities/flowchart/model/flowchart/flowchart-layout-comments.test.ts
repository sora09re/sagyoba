import { describe, expect, it } from "vite-plus/test";
import {
  applyFlowchartNodePositions,
  readFlowchartLayoutComments,
  writeFlowchartLayoutComments,
} from "./flowchart-layout-comments";
import type { FlowchartDiagram } from "../studio-file/types";

describe("flowchart layout comments", () => {
  it("reads layout lines with any indentation and keeps the last line for the same ID", () => {
    const positions = readFlowchartLayoutComments(
      [
        "flowchart LR",
        "%% layout api 400 40",
        "  %%layout db -12.5 8",
        "  %% layout api 10 20",
        "  %% layout broken x 1",
        "  %% sagyoba-mode: c4-context",
        "  api --> db",
      ].join("\n"),
    );

    expect([...positions]).toEqual([
      ["api", { x: 10, y: 20 }],
      ["db", { x: -12.5, y: 8 }],
    ]);
  });

  it("moves only the nodes that have a position", () => {
    const diagram = makeDiagram();
    const result = applyFlowchartNodePositions(diagram, new Map([["B", { x: 300, y: 40 }]]));

    expect(result.nodes.map((node) => [node.id, node.position])).toEqual([
      ["A", { x: 1, y: 2 }],
      ["B", { x: 300, y: 40 }],
    ]);
    expect(applyFlowchartNodePositions(diagram, new Map())).toBe(diagram);
  });

  it("replaces old layout lines and keeps every other line as written", () => {
    const code = [
      "---",
      "title: 例",
      "---",
      "flowchart LR",
      "  %% layout A 0 0",
      "  A[エー] -->|呼ぶ| B[(ビー)]",
      "  classDef c fill:#fff",
      "",
    ].join("\n");

    expect(writeFlowchartLayoutComments(code, makeDiagram())).toBe(
      [
        "---",
        "title: 例",
        "---",
        "flowchart LR",
        "  A[エー] -->|呼ぶ| B[(ビー)]",
        "  classDef c fill:#fff",
        "  %% layout A 1 2",
        "  %% layout B 4 -6",
        "",
      ].join("\n"),
    );
  });

  it("writes layout lines inside a Markdown code block", () => {
    expect(
      writeFlowchartLayoutComments("```mermaid\nflowchart TB\n  A --> B\n```", makeDiagram()),
    ).toBe("```mermaid\nflowchart TB\n  A --> B\n  %% layout A 1 2\n  %% layout B 4 -6\n```");
  });

  it("reads back the positions it wrote", () => {
    const diagram = makeDiagram();
    const written = writeFlowchartLayoutComments("flowchart TB\n  A --> B", diagram);

    expect(Object.fromEntries(readFlowchartLayoutComments(written))).toEqual({
      A: { x: 1, y: 2 },
      B: { x: 4, y: -6 },
    });
  });
});

function makeDiagram(): FlowchartDiagram {
  return {
    id: "test",
    type: "flowchart",
    direction: "TB",
    title: "Test",
    createdAt: "now",
    updatedAt: "now",
    nodes: [
      { id: "A", order: 0, label: "A", shape: "process", position: { x: 1, y: 2 } },
      { id: "B", order: 1, label: "B", shape: "process", position: { x: 4.4, y: -5.6 } },
    ],
    edges: [],
  };
}
