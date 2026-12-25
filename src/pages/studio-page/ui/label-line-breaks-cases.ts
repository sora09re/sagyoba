const flowchart = `flowchart LR
  subgraph g["倉庫"]
    b["在庫"]
  end
  a["注文"] -->|"確認"| b`;
const sequence = `sequenceDiagram
  participant a as 注文
  participant b as 在庫
  alt ある
    a->>b: 確認
  else ない
    b-->>a: 断る
  end
  Note over a: 夜間`;
const classDiagram = "classDiagram\n  class A\n  class B\n  A --> B : 参照";
const state = `stateDiagram-v2
  state "受付" as A
  state "処理" as X {
    state "確認" as C
  }
  A --> X: 送信`;

export const inspectorCases = [
  {
    label: '[data-id="a"] .flow-node > span',
    name: "flowchart node",
    source: flowchart,
    textbox: "ノードのテキスト",
  },
  {
    label: ".sequence-message-label",
    name: "sequence message",
    source: sequence,
    textbox: "ラベル",
  },
  {
    label: ".state-transition-label",
    name: "state transition",
    source: state,
    textbox: "イベント",
  },
  {
    label: ".class-relation-label",
    name: "class relation",
    source: classDiagram,
    textbox: "ラベル",
  },
  {
    label: ".class-relation-label",
    name: "ER relationship",
    source: 'erDiagram\n  A ||--o{ B : "持つ"',
    textbox: "ラベル",
  },
] as const;
