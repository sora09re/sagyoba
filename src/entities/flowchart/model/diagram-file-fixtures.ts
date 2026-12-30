import { sequenceDiagramTemplate } from "./sequence-template";
import {
  classDiagramTemplate,
  erDiagramTemplate,
  mindmapTemplate,
  stateDiagramTemplate,
} from "./text-diagram-template";
import type { MindmapTopic, StudioFile } from "./types";

const trickyText = 'a:b; #1 "q" <T> {x} 100% ＆ 日本語';

function toClass(id: string, name: string, order: number) {
  return { attributes: [], id, methods: [], name, order };
}

function toEntity(id: string, name: string, order: number) {
  return {
    attributes: [{ comment: trickyText, id: "a", name: "id", order: 1, type: "string" }],
    id,
    name,
    order,
  };
}

function toTopic(id: string, label: string): MindmapTopic {
  return { children: [], id, label, shape: "default" };
}

/** 記号を含む文字、重なった名前、予約語の名前を入れた図。 */
export const trickyDiagrams: readonly StudioFile[] = [
  {
    ...classDiagramTemplate,
    classModel: {
      classes: [
        { ...toClass("class_1", "注文", 1), namespaceId: "namespace_1" },
        { ...toClass("class_2", "注文", 2), namespaceId: "namespace_2" },
        {
          ...toClass("class_3", trickyText, 3),
          namespaceId: "namespace_1",
          stereotype: "interface",
          attributes: [{ id: "a", name: "x{}", order: 1, type: "A#;B", visibility: "protected" }],
        },
        toClass("class_4", "Box~T~", 4),
        { ...toClass("class_5", "class", 5), namespaceId: "namespace_3" },
      ],
      // クラスと同じ名前の枠、予約語の枠、記号を含む枠。
      namespaces: [
        { id: "namespace_1", name: "注文", order: 1 },
        { id: "namespace_2", name: "note", order: 2 },
        { id: "namespace_3", name: trickyText, order: 3 },
      ],
      notes: [
        { classId: "class_1", id: "note_1", order: 1, text: `${trickyText}\n2行目 \\n C:\\new` },
        { classId: "class_1", id: "note_2", order: 2, position: { x: -40, y: 7 }, text: "2枚目" },
        { classId: "class_5", id: "note_3", order: 3, text: "" },
        { id: "note_4", order: 4, text: "<br/> note for A {" },
      ],
      relations: [
        {
          fromClassId: "class_4",
          id: "r",
          label: trickyText,
          order: 1,
          toClassId: "class_3",
          type: "association",
        },
      ],
    },
  },
  {
    ...erDiagramTemplate,
    erModel: {
      entities: [
        toEntity("e1", "USER", 1),
        toEntity("e2", "USER", 2),
        toEntity("e3", "注文 明細 50% \\", 3),
      ],
      relationships: [
        {
          fromCardinality: "one",
          fromEntityId: "e1",
          id: "r",
          label: trickyText,
          order: 1,
          toCardinality: "one-or-more",
          toEntityId: "e3",
        },
      ],
    },
  },
  {
    ...mindmapTemplate,
    mindmapModel: {
      root: {
        ...toTopic("topic_1", trickyText),
        children: [
          toTopic("topic_2", "注文"),
          { ...toTopic("topic_3", "注文"), children: [toTopic("topic_4", "direction LR")] },
          toTopic("topic_5", "mindmap の書き方"),
          { ...toTopic("topic_6", `${trickyText}\n2行目`), shape: "cloud", textId: trickyText },
          { ...toTopic("topic_7", "本"), className: "urgent large", icon: "fa fa-book" },
        ],
        shape: "hexagon",
      },
    },
  },
  {
    ...stateDiagramTemplate,
    stateModel: {
      states: [
        { id: "start", kind: "start", label: "開始", order: 1 },
        { id: "s1", kind: "state", label: `${trickyText}\n2行目`, order: 2 },
      ],
      transitions: [
        {
          fromStateId: "start",
          guard: "x > 0",
          id: "t",
          label: "a:b; #1 c",
          order: 1,
          toStateId: "s1",
        },
      ],
    },
  },
  {
    ...sequenceDiagramTemplate,
    messages: sequenceDiagramTemplate.messages.map((message) =>
      Object.assign({}, message, { label: `${trickyText}\n2行目` }),
    ),
    participants: sequenceDiagramTemplate.participants.map((participant) =>
      Object.assign({}, participant, { label: trickyText }),
    ),
  },
];

/** 名前をすべて消した図。 */
export const unnamedDiagrams: readonly StudioFile[] = [
  {
    ...classDiagramTemplate,
    classModel: {
      classes: [toClass("class_1", "", 1), toClass("class_2", " ", 2)],
      relations: [],
    },
  },
  {
    ...erDiagramTemplate,
    erModel: {
      entities: [
        toEntity("e1", "", 1),
        {
          attributes: [
            { id: "a", name: "", order: 1, type: "" },
            { id: "b", name: "id 番号", order: 2, type: "1:n" },
          ],
          id: "e2",
          name: " ",
          order: 2,
        },
      ],
      relationships: [],
    },
  },
  {
    ...stateDiagramTemplate,
    stateModel: {
      states: [{ id: "s1", kind: "state", label: "", order: 1 }],
      transitions: [{ fromStateId: "s1", id: "t", label: "", order: 1, toStateId: "s1" }],
    },
  },
  {
    ...sequenceDiagramTemplate,
    extensions: [
      { id: "n", kind: "note", label: "", order: 3, participantId: "participant_1" },
      { id: "o", kind: "opt", label: "", order: 4, participantId: "participant_1" },
    ],
    messages: sequenceDiagramTemplate.messages.map((message) =>
      Object.assign({}, message, { label: "" }),
    ),
    participants: sequenceDiagramTemplate.participants.map((participant) =>
      Object.assign({}, participant, { label: "" }),
    ),
  },
];

/** 人や AI が書いたファイル。図が持たない行（コメント、色、リンクなど）を含む。 */
export const handWrittenFiles = {
  class: `---
title: 注文の型
config:
  theme: dark
---
classDiagram
  direction LR
  %% 型の説明
  class Order["注文"]:::hot {
    +id: string
  }
  class Item~T~
  Order "1" --> "0..*" Item : 明細
  namespace Stock["在庫"] {
    class Shelf:::hot
  }
  classDef hot fill:#f00
  style Item fill:#0f0
  style Stock fill:#00f
  click Order href "https://example.com/"
`,
  er: `erDiagram
  direction LR
  %% 説明
  顧客:::hot {
    string id PK "主キー"
  }
  顧客 ||--o{ ORDER : places
  classDef hot fill:#f00
  style ORDER fill:#0f0
`,
  mindmap: `mindmap
  %% 説明
  root((旅行))
    direction LR
    accTitle: 題名
    a:::b
    hot[着替え]
      ::icon(fa fa-suitcase)
      :::urgent large
    style hot fill:#f00
`,
  sequence: `sequenceDiagram
  title: 注文の流れ
  autonumber 10 5
  %% 説明
  participant A as 利用者
  participant api-server as API
  link A: Docs @ https://example.com/
  A->>+api-server: POST /orders: 作成
  alt 在庫あり
    api-server->>api-server: 保存
    Note over A,api-server: 確定
  else
    api-server--)A: 失敗#59; 再試行
  end
  api-server-->>-A: 201
`,
  state: `stateDiagram-v2
  direction LR
  %% 説明
  [*] --> 待ち
  待ち --> s1 : 開始 [残り > 0] / 記録
  state "処理 中" as s1
  state 外側 {
    direction TB
    [*] --> 内側
    内側 --> [*]
  }
  s1 --> 外側
  classDef hot fill:#f00
  class s1 hot
  待ち:::hot --> [*]
`,
} as const;

/** 上のファイルを画面で編集しても、残すはずの行。 */
export const keptLines: Readonly<Record<keyof typeof handWrittenFiles, readonly string[]>> = {
  class: [
    "config:",
    "direction LR",
    "%% 型の説明",
    'cssClass "Order" hot',
    'cssClass "Shelf" hot',
    "style Stock fill:#00f",
    "classDef hot fill:#f00",
    "style Item fill:#0f0",
    'click Order href "https://example.com/"',
    "class Item~T~ {",
  ],
  er: [
    "direction LR",
    "%% 説明",
    "class 顧客 hot",
    "classDef hot fill:#f00",
    "style ORDER fill:#0f0",
  ],
  mindmap: [
    "%% 説明",
    'root(("旅行"))',
    'hot["着替え"]',
    "::icon(fa fa-suitcase)",
    ":::urgent large",
  ],
  sequence: [
    "autonumber 10 5",
    "%% 説明",
    "link A: Docs @ https://example.com/",
    "A->>api_server: POST /orders: 作成",
  ],
  state: ["direction LR", "%% 説明", "classDef hot fill:#f00", "class s1 hot", "待ち:::hot"],
};
