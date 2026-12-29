import { describe, expect, it } from "vite-plus/test";
import { importDiagramMermaid } from "../studio-file/diagram-import";
import { generateDiagramMermaid } from "../studio-file/diagram-mermaid";

const cases = [
  {
    expected: {
      edges: [{ label: "\n確認" }],
      groups: [{ label: "\n倉庫" }],
      nodes: [{ label: "\n在庫" }, { label: "\n\n注文" }],
    },
    kind: "flowchart with leading line breaks",
    source: `flowchart LR
      subgraph g["⏎倉庫"]
        b["⏎在庫"]
      end
      a["⏎⏎注文"] -->|"⏎確認"| b`,
    written: ['"<br/><br/>注文"', '|"<br/>確認"|', '["<br/>倉庫"]'],
  },
  {
    expected: {
      edges: [{ label: "在庫を\n確かめる" }],
      groups: [{ label: "倉庫の\n担当" }],
      nodes: [{ label: "在庫" }, { label: "注文を\n受ける" }],
    },
    kind: "flowchart",
    source: `flowchart LR
      subgraph g["倉庫の⏎担当"]
        b["在庫"]
      end
      a["注文を⏎受ける"] -->|"在庫を⏎確かめる"| b`,
    written: ['"注文を<br/>受ける"', '|"在庫を<br/>確かめる"|', '["倉庫の<br/>担当"]'],
  },
  {
    expected: {
      edges: [{ label: "注文を\n保存する", technology: "SQL" }],
      groups: [{ label: "注文\nシステム" }],
      nodes: [
        { description: "注文を受け付け、\n決済を頼む", label: "注文\nAPI", technology: "Node.js" },
        { label: "注文 DB" },
      ],
    },
    kind: "C4",
    source: `flowchart LR
      %% sagyoba-mode: c4-container
      subgraph g["注文⏎システム [ソフトウェアシステム]"]
        a["注文⏎API⏎[コンテナ: Node.js]⏎注文を受け付け、⏎決済を頼む"]
        b["注文 DB⏎[コンテナ]"]
      end
      a -->|"注文を⏎保存する⏎[SQL]"| b
      class a c4Container
      class b c4Database`,
    written: [
      '"注文<br/>API<br/>[コンテナ: Node.js]<br/>注文を受け付け、<br/>決済を頼む"',
      '|"注文を<br/>保存する<br/>[SQL]"|',
      '["注文<br/>システム [ソフトウェアシステム]"]',
    ],
  },
];

describe.each(["<br>", "<br/>", "<br />"])("%s in Mermaid labels", (tag) => {
  it.each(cases)(
    "is a line break in a $kind diagram, and is written back as one",
    async ({ expected, source, written }) => {
      const diagram = await importDiagramMermaid(source.replaceAll("⏎", tag));
      expect(diagram).toMatchObject(expected);

      const code = generateDiagramMermaid(diagram);
      for (const text of written) expect(code).toContain(text);
      expect(await importDiagramMermaid(code)).toMatchObject(expected);
    },
  );
});
