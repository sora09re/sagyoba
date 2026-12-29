import mermaid from "mermaid";
import { expect, it } from "vite-plus/test";
import { mergeFlowchartFile } from "./flowchart-file-merge";
import { writeFlowchartFileText } from "./flowchart-file-text";
import { importFlowchartMermaid } from "./flowchart-import";

const source = `flowchart LR
  accTitle: 注文の流れ
  accDescr {
    注文から保存まで
  }
  web["画面 (v1)"]:::hot --> api[注文API]
  api & web --> db[(注文DB)]
  db --> mail{{メール}}
  classDef hot fill:#f00
  linkStyle default stroke:#999
  linkStyle 0,3 stroke:#00f
  linkStyle 2 stroke:#0a0
  click web "https://example.com/" "開く"
`;

it("writes text that Mermaid still draws with the same colors after an edge is removed", async () => {
  mermaid.initialize({ securityLevel: "loose", startOnLoad: false });
  const imported = await importFlowchartMermaid(source);
  const { diagram } = mergeFlowchartFile({ code: source, current: undefined, imported });
  expect(diagram.edges.map((edge) => `${edge.from.id}-${edge.to.id}`)).toEqual([
    "web-api",
    "api-db",
    "web-db",
    "db-mail",
  ]);
  const edited = { ...diagram, edges: diagram.edges.filter((edge) => edge.from.id !== "api") };
  const text = writeFlowchartFileText(edited, source, diagram.edges);
  const { svg } = await mermaid.render("kept-lines", text);
  const page = new DOMParser().parseFromString(svg, "text/html");
  // 既定の色の後に線ごとの色が並ぶので、使われる最後の色を見る。
  const strokes = [...page.querySelectorAll(".edgePaths path")].map((path) =>
    [...String(path.getAttribute("style")).matchAll(/stroke:\s*(#\w+)/gu)].at(-1)?.at(1),
  );

  expect(strokes).toEqual(["#00f", "#0a0", "#00f"]);
  expect(page.querySelector("title")?.textContent).toBe("注文の流れ");
  expect(page.querySelector("desc")?.textContent).toContain("注文から保存まで");
  expect(page.querySelectorAll(".node.hot")).toHaveLength(1);
  expect(svg).toContain("https://example.com/");
});
