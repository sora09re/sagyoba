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

export type EditorCase = {
  /** その場の編集欄を開く、図の上の文字。 */
  readonly label: string;
  readonly name: string;
  /** 編集を始める操作。線は、選ぶと欄が出る。 */
  readonly open: "click" | "double-click";
  /** 文字のまん中が押せないときの、文字の左上からの位置。 */
  readonly position?: { readonly x: number; readonly y: number };
  readonly source: string;
  readonly textbox: string;
};

export const editorCases: readonly EditorCase[] = [
  {
    label: ".class-relation-label",
    name: "class relation",
    open: "click",
    source: classDiagram,
    textbox: "接続ラベル",
  },
  {
    label: '[data-id="a"] .flow-node > span',
    name: "flowchart node",
    open: "double-click",
    source: flowchart,
    textbox: "ノードのタイトル",
  },
  {
    label: ".flow-edge-label",
    name: "flowchart edge",
    open: "click",
    source: flowchart,
    textbox: "接続ラベル",
  },
  {
    label: ".flow-group-label",
    name: "flowchart group",
    open: "double-click",
    source: flowchart,
    textbox: "グループのタイトル",
  },
  {
    label: ".sequence-message-label",
    name: "sequence message",
    open: "double-click",
    source: sequence,
    textbox: "メッセージをその場で編集",
  },
  {
    label: ".sequence-participant-node-top text",
    name: "sequence participant",
    open: "double-click",
    source: sequence,
    textbox: "参加者名をその場で編集",
  },
  {
    label: ".sequence-note text",
    name: "sequence note",
    open: "double-click",
    source: sequence,
    textbox: "ノートをその場で編集",
  },
  {
    label: ".sequence-fragment-tab text",
    name: "sequence fragment",
    open: "double-click",
    source: sequence,
    // 文字のまん中には、参加者の生命線が重なる。
    position: { x: 3, y: 8 },
    textbox: "枠の条件をその場で編集",
  },
  {
    label: ".sequence-fragment-branch-label",
    name: "sequence branch",
    open: "double-click",
    source: sequence,
    position: { x: 3, y: 8 },
    textbox: "区切りの文字をその場で編集",
  },
  {
    label: '[data-state-id="A"] .state-node-label',
    name: "state",
    open: "double-click",
    source: state,
    textbox: "状態名",
  },
  {
    label: ".state-composite-label",
    name: "composite state",
    open: "double-click",
    source: state,
    textbox: "状態名",
  },
];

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
