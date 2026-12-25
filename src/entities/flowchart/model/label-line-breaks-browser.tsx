import { describe, expect, it } from "vite-plus/test";
import { importDiagramMermaid } from "./diagram-import";
import { generateDiagramMermaid } from "./diagram-mermaid";

/** source の「⏎」を、タグに置き換えて読む。 */
const cases = [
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
  {
    expected: {
      extensions: [
        { branches: [{ label: "在庫が\nない" }], kind: "alt", label: "在庫が\nある" },
        { kind: "note", label: "夜間は\n止まる" },
      ],
      messages: [{ label: "在庫を\n確かめる" }, { label: "断る" }],
      participants: [{ label: "注文\nサービス" }, { label: "在庫" }],
    },
    kind: "sequence",
    source: `sequenceDiagram
      participant a as 注文⏎サービス
      participant b as 在庫
      alt 在庫が⏎ある
        a->>b: 在庫を⏎確かめる
      else 在庫が⏎ない
        b->>a: 断る
      end
      Note over b: 夜間は⏎止まる`,
    written: [
      "as 注文<br/>サービス",
      "alt 在庫が<br/>ある",
      ": 在庫を<br/>確かめる",
      "else 在庫が<br/>ない",
      ": 夜間は<br/>止まる",
    ],
  },
  {
    expected: {
      stateModel: {
        states: [{ label: "確認\n待ち" }, { label: "確定" }],
        transitions: [
          { action: "確認の\nメールを送る", guard: "在庫が\nある", label: "在庫を\n確かめた" },
          { label: "取り\n消した" },
        ],
      },
    },
    kind: "state",
    source: `stateDiagram-v2
      state "確認⏎待ち" as a
      state "確定" as b
      a --> b : 在庫を⏎確かめた [在庫が⏎ある] / 確認の⏎メールを送る
      b --> a : 取り⏎消した`,
    written: [
      '"確認<br/>待ち"',
      ": 在庫を<br/>確かめた [在庫が<br/>ある] / 確認の<br/>メールを送る",
    ],
  },
  {
    expected: { classModel: { relations: [{ label: "注文を\n持つ" }] } },
    kind: "class",
    source: `classDiagram
      A --> B : 注文を⏎持つ`,
    written: ["A --> B : 注文を<br/>持つ"],
  },
  {
    expected: { erModel: { relationships: [{ label: "注文を\n持つ" }] } },
    kind: "ER",
    source: `erDiagram
      A ||--o{ B : "注文を⏎持つ"`,
    written: ['A ||--o{ B : "注文を<br/>持つ"'],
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
