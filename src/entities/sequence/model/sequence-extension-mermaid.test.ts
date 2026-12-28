import { describe, expect, it } from "vite-plus/test";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { sequenceDiagramTemplate } from "./sequence-template";
import type { SequenceExtension } from "./sequence-diagram-types";

describe("generateSequenceMermaid extensions", () => {
  it("outputs sequence extension blocks", () => {
    expect(
      generateSequenceMermaid({
        ...sequenceDiagramTemplate,
        extensions: sequenceExtensions,
        messages: [],
      }),
    ).toContain(expectedExtensionMermaid);
  });

  it("writes nested fragments, branches and notes in order", () => {
    const messages = sequenceDiagramTemplate.messages;
    const code = generateSequenceMermaid({
      ...sequenceDiagramTemplate,
      extensions: [
        createExtension("loop", "毎分", 1),
        createExtension("alt", "成功", 2, {
          branches: [{ id: "branch_1", label: "失敗" }],
          parentId: "extension_1",
        }),
        createExtension("note", "メモ", 5, { parentId: "extension_2", sectionId: "branch_1" }),
      ],
      messages: [
        { ...messages[0], order: 3, parentId: "extension_2" },
        { ...messages[1], order: 4, parentId: "extension_2", sectionId: "branch_1" },
      ],
    });

    expect(code).toContain(
      [
        "  loop 毎分",
        "    alt 成功",
        "      participant_1->>participant_2: リクエスト",
        "    else 失敗",
        "      participant_2-->>participant_1: レスポンス",
        "      Note over participant_1,participant_2: メモ",
        "    end",
        "  end",
      ].join("\n"),
    );
  });
});

const sequenceExtensions: readonly SequenceExtension[] = [
  createExtension("note", "入力を確認", 1, { notePlacement: "over" }),
  createExtension("loop", "再試行", 2),
  createExtension("alt", "成功", 3, {
    participantId: "participant_2",
    secondParticipantId: "participant_1",
  }),
  createExtension("parallel", "並行確認", 4),
  createExtension("critical", "排他制御", 5, {
    participantId: "participant_2",
    secondParticipantId: "participant_1",
  }),
  createExtension("break", "キャンセル", 6),
  createExtension("activation", "処理中", 7, { participantId: "participant_2" }),
];

/** 中身のない枠は、枠だけを書く。区切り（else など）は、なければ、はじめの名前で作る。 */
const expectedExtensionMermaid = [
  "  Note over participant_1,participant_2: 入力を確認",
  "  loop 再試行",
  "  end",
  "  alt 成功",
  "  else その他",
  "  end",
  "  par 並行確認",
  "  and 並行処理",
  "  end",
  "  critical 排他制御",
  "  option 代替",
  "  end",
  "  break キャンセル",
  "  end",
  "  activate participant_2",
  "  deactivate participant_2",
].join("\n");

function createExtension(
  kind: SequenceExtension["kind"],
  label: string,
  order: number,
  input: Partial<SequenceExtension> = {},
): SequenceExtension {
  return {
    id: `extension_${order}`,
    kind,
    label,
    order,
    participantId: "participant_1",
    secondParticipantId: "participant_2",
    ...input,
  };
}
