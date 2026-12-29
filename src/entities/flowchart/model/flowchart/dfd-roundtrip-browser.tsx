import { expect, it } from "vite-plus/test";
import { dfdTemplate } from "./dfd";
import { importFlowchartMermaid } from "./flowchart-import";
import { generateFlowchartMermaid } from "./flowchart-mermaid";
import { changeNodeColor } from "./flowchart-diagram";

it("restores a DFD with its shapes and colors from its Mermaid text", async () => {
  const code = generateFlowchartMermaid(
    changeNodeColor(dfdTemplate, { color: "blue", nodeId: "accept" }),
  );
  const imported = await importFlowchartMermaid(code);

  expect(imported.mode).toBe("dfd");
  expect(imported.nodes.map(({ id, label, shape }) => ({ id, label, shape }))).toEqual(
    dfdTemplate.nodes.map(({ id, label, shape }) => ({ id, label, shape })),
  );
  expect(imported.nodes.find((node) => node.id === "accept")?.color).toBe("blue");
  expect(generateFlowchartMermaid(imported)).toBe(code);
});
