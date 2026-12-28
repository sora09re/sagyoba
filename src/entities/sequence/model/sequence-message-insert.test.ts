import { assert, constantFrom, option, property } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { addSequenceExtension } from "./sequence-diagram-extension";
import { removeSequenceMessage } from "./sequence-diagram";
import { addSequenceMessage, insertSequenceMessage } from "./sequence-message-insert";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { sequenceDiagramTemplate } from "./sequence-template";
import type { SequenceDiagram, SequenceExtension } from "./sequence-diagram-types";

const loop: SequenceExtension = {
  id: "extension_loop",
  kind: "loop",
  label: "再試行",
  order: 2,
  participantId: "participant_1",
  secondParticipantId: "participant_2",
};
const note: SequenceExtension = {
  id: "extension_note",
  kind: "note",
  label: "補足",
  notePlacement: "over",
  order: 5,
  participantId: "participant_1",
  secondParticipantId: "participant_2",
};
const diagram: SequenceDiagram = {
  ...sequenceDiagramTemplate,
  extensions: [loop, note],
  messages: [
    toMessage("message_1", "最初", 1),
    { ...toMessage("message_2", "枠の中1", 3), parentId: "extension_loop" },
    { ...toMessage("message_3", "枠の中2", 4), parentId: "extension_loop" },
    toMessage("message_4", "最後", 6),
  ],
};

describe("insertSequenceMessage", () => {
  it("inserts before the given message and keeps the rest of the Mermaid code", () => {
    const next = insertSequenceMessage(diagram, {
      beforeItemId: "message_4",
      fromParticipantId: "participant_2",
      label: "新しい",
      toParticipantId: "participant_1",
    });

    expect(toBodyLines(next)).toEqual([
      "  participant_1->>participant_2: 最初",
      "  loop 再試行",
      "    participant_1->>participant_2: 枠の中1",
      "    participant_1->>participant_2: 枠の中2",
      "  end",
      "  Note over participant_1,participant_2: 補足",
      "  participant_2->>participant_1: 新しい",
      "  participant_1->>participant_2: 最後",
    ]);
  });

  it("puts the message inside the frame when the target is inside the frame", () => {
    const next = insertSequenceMessage(diagram, {
      beforeItemId: "message_3",
      fromParticipantId: "participant_1",
      label: "新しい",
      toParticipantId: "participant_1",
    });

    expect(toBodyLines(next).slice(1, 6)).toEqual([
      "  loop 再試行",
      "    participant_1->>participant_2: 枠の中1",
      "    participant_1->>participant_1: 新しい",
      "    participant_1->>participant_2: 枠の中2",
      "  end",
    ]);
  });

  it("inserts before a frame or a note, and appends without a target", () => {
    const beforeLoop = insertSequenceMessage(diagram, {
      beforeItemId: "extension_loop",
      fromParticipantId: "participant_1",
      label: "前",
      toParticipantId: "participant_2",
    });
    const appended = insertSequenceMessage(diagram, {
      fromParticipantId: "participant_1",
      label: "後",
      toParticipantId: "participant_2",
    });

    expect(toBodyLines(beforeLoop)[1]).toBe("  participant_1->>participant_2: 前");
    expect(toBodyLines(appended).at(-1)).toBe("  participant_1->>participant_2: 後");
  });

  it("ignores unknown participants", () => {
    expect(
      insertSequenceMessage(diagram, { fromParticipantId: "missing", toParticipantId: "x" }),
    ).toBe(diagram);
  });

  it("keeps the Mermaid code after inserting and removing a message anywhere", () => {
    const itemIds = [...diagram.messages, loop, note].map((item) => item.id);

    assert(
      property(option(constantFrom(...itemIds), { nil: undefined }), (beforeItemId) => {
        const inserted = insertSequenceMessage(diagram, {
          beforeItemId,
          fromParticipantId: "participant_1",
          label: "差し込み",
          toParticipantId: "participant_2",
        });
        const newMessageId = inserted.messages
          .filter((message) => message.label === "差し込み")
          .map((message) => message.id)
          .join("");

        expect(toBodyLines(inserted)).toHaveLength(toBodyLines(diagram).length + 1);
        expect(
          generateSequenceMermaid(removeSequenceMessage(inserted, { messageId: newMessageId })),
        ).toBe(generateSequenceMermaid(diagram));
      }),
    );
  });
});

describe("addSequenceMessage", () => {
  it("adds right below the selected message, between the same two participants", () => {
    const reply = { ...toMessage("message_1", "最初", 1), ...backward };
    const next = addSequenceMessage(
      { ...diagram, messages: [reply, ...diagram.messages.slice(1)] },
      { afterItemId: "message_1" },
    );

    expect(toBodyLines(next).slice(0, 3)).toEqual([
      "  participant_2->>participant_1: 最初",
      "  participant_2->>participant_1: メッセージ 5",
      "  loop 再試行",
    ]);
  });

  it("stays inside the frame below its last message, and goes outside below the frame", () => {
    const inside = addSequenceMessage(diagram, { afterItemId: "message_3" });
    const outside = addSequenceMessage(diagram, { afterItemId: "extension_loop" });

    expect(toBodyLines(inside).slice(3, 6)).toEqual([
      "    participant_1->>participant_2: 枠の中2",
      "    participant_1->>participant_2: メッセージ 5",
      "  end",
    ]);
    expect(toBodyLines(outside).slice(4, 7)).toEqual([
      "  end",
      "  participant_1->>participant_2: メッセージ 5",
      "  Note over participant_1,participant_2: 補足",
    ]);
  });

  it("adds below a note on one participant, to its neighbor", () => {
    const lastNote = { ...note, participantId: "participant_2", secondParticipantId: undefined };
    const next = addSequenceMessage(
      { ...diagram, extensions: [loop, lastNote] },
      { afterItemId: note.id },
    );

    expect(toBodyLines(next).slice(-2)).toEqual([
      "  participant_2->>participant_1: メッセージ 5",
      "  participant_1->>participant_2: 最後",
    ]);
  });

  it("appends at the end without a selection, also after a note", () => {
    const noteLast = { ...note, order: 7 };
    const next = addSequenceMessage({ ...diagram, extensions: [loop, noteLast] });

    expect(toBodyLines(next).at(-1)).toBe("  participant_1->>participant_2: メッセージ 5");
  });
});

describe("sequence notes", () => {
  it("does not hide a message when a note is added", () => {
    const withNote = addSequenceExtension(sequenceDiagramTemplate, { kind: "note" });

    expect(toBodyLines(withNote)).toEqual([
      "  participant_1->>participant_2: リクエスト",
      "  participant_2-->>participant_1: レスポンス",
      "  Note over participant_1,participant_2: 補足",
    ]);
  });
});

const backward = { fromParticipantId: "participant_2", toParticipantId: "participant_1" };

function toMessage(id: string, label: string, order: number): SequenceDiagram["messages"][number] {
  return {
    fromParticipantId: "participant_1",
    id,
    label,
    order,
    toParticipantId: "participant_2",
    type: "sync",
  };
}

function toBodyLines(target: SequenceDiagram): string[] {
  return generateSequenceMermaid(target)
    .split("\n")
    .filter((line) => !line.startsWith("  participant ") && line !== "sequenceDiagram");
}
