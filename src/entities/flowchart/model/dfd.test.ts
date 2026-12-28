import { describe, expect, it } from "vite-plus/test";
import { dfdTemplate } from "./dfd";
import { addNode } from "./flowchart-diagram";
import { generateFlowchartMermaid } from "./flowchart-mermaid";

describe("DFD", () => {
  it("writes the mode comment and the three shapes", () => {
    const code = generateFlowchartMermaid(dfdTemplate);

    expect(code).toContain("flowchart LR\n  %% sagyoba-mode: dfd\n");
    expect(code).toContain('customer@{ shape: rect, label: "お客さん" }');
    expect(code).toContain("accept@{ shape: circle,");
    expect(code).toContain("orders@{ shape: cyl,");
  });

  it("adds a process", () => {
    const node = addNode(dfdTemplate).nodes.at(-1);

    expect(node).toMatchObject({ shape: "circle" });
    expect(node?.kind).toBeUndefined();
  });

  it("always passes the data of the template through a process", () => {
    const shapes = new Map(dfdTemplate.nodes.map((node) => [node.id, node.shape]));

    for (const { from, to } of dfdTemplate.edges) {
      expect([shapes.get(from.id), shapes.get(to.id)]).toContain("circle");
    }
  });
});
