import { describe, expect, it } from "vite-plus/test";
import type { SequenceDiagram, SequenceExtension } from "../model/sequence-diagram-types";
import { addSequenceFragmentBranch } from "../model/sequence-fragment-branches";
import { addSequenceParticipant } from "../model/sequence-diagram";
import { insertSequenceMessage } from "../model/sequence-message-insert";
import { sequenceDiagramTemplate } from "../model/sequence-template";
import { wrapSequenceItemsInFragment } from "../model/sequence-fragment-editing";
import { messageRowHeight, participantBoxMinWidth } from "./sequence-canvas-geometry";
import { createSequenceCanvasMetrics } from "./sequence-canvas-layout";
import { createSequenceTimelineLayout } from "./sequence-canvas-timeline";
import { measureSequenceText, wrapSequenceText } from "./sequence-text-measure";

const longLabel = "ログイン画面でメールアドレスとパスワードを入力して送信する";

function toMetrics(diagram: SequenceDiagram) {
  const extensions = diagram.extensions ?? [];

  return createSequenceCanvasMetrics({
    extensions,
    messages: diagram.messages,
    participants: diagram.participants,
    timelineLayout: createSequenceTimelineLayout(diagram),
  });
}

function toNoteBox(metrics: ReturnType<typeof toMetrics>, noteId: string) {
  const box = metrics.noteBoxById.get(noteId);

  if (box === undefined) {
    throw new Error(`The note ${noteId} has no box.`);
  }

  return box;
}

function toGap(diagram: SequenceDiagram): number {
  const metrics = toMetrics(diagram);

  return (metrics.participantX[1] ?? 0) - (metrics.participantX[0] ?? 0);
}

describe("sequence canvas layout", () => {
  it("keeps the default spacing for short labels", () => {
    const metrics = toMetrics(sequenceDiagramTemplate);

    expect(metrics.participantWidth).toEqual([participantBoxMinWidth, participantBoxMinWidth]);
    expect(toGap(sequenceDiagramTemplate)).toBe(200);
    expect(metrics.rowHeight).toEqual([messageRowHeight, messageRowHeight]);
  });

  it("widens the gap so a long message label fits between the participants", () => {
    const [first, ...rest] = sequenceDiagramTemplate.messages;
    const diagram = {
      ...sequenceDiagramTemplate,
      messages: [{ ...first, label: longLabel }, ...rest],
    };

    expect(toGap(diagram)).toBeGreaterThanOrEqual(measureSequenceText(longLabel, "message") + 32);
  });

  it("widens a participant box to fit its name", () => {
    const name = "認証サーバー（OAuth 2.0 / OpenID Connect）";
    const [first, second] = sequenceDiagramTemplate.participants;
    const metrics = toMetrics({
      ...sequenceDiagramTemplate,
      participants: [first, { ...second, label: name }],
    });

    expect(metrics.participantWidth[1]).toBeGreaterThanOrEqual(
      measureSequenceText(name, "participant") + 24,
    );
  });

  it("wraps a long note and makes its row taller", () => {
    const note: SequenceExtension = {
      id: "extension_1",
      kind: "note",
      label: "パスワードはハッシュ化して比較し、失敗が5回を超えたらアカウントを一時ロックする",
      notePlacement: "right-of",
      order: 3,
      participantId: "participant_2",
    };
    const metrics = toMetrics({ ...sequenceDiagramTemplate, extensions: [note] });
    const box = toNoteBox(metrics, note.id);

    expect(box.lines.length).toBeGreaterThan(1);
    expect(metrics.rowHeight[2]).toBeGreaterThan(messageRowHeight);
    expect(box.x + box.width).toBeLessThanOrEqual(metrics.width);
  });
});

describe("fragment layout", () => {
  it("puts a nested frame inside its outer frame and gives each frame its own rows", () => {
    const loop = wrapSequenceItemsInFragment(sequenceDiagramTemplate, {
      itemIds: ["message_1", "message_2"],
      kind: "loop",
    });
    const nested = addSequenceFragmentBranch(
      wrapSequenceItemsInFragment(loop, { itemIds: ["message_2"], kind: "alt" }),
      { fragmentId: "extension_2" },
    );
    const metrics = toMetrics(nested);
    const outer = metrics.fragmentBoxById.get("extension_1");
    const inner = metrics.fragmentBoxById.get("extension_2");

    expect(outer).toBeDefined();
    expect(inner).toBeDefined();
    expect(inner!.x).toBeGreaterThan(outer!.x);
    expect(inner!.x + inner!.width).toBeLessThan(outer!.x + outer!.width);
    expect(inner!.y).toBeGreaterThan(outer!.y);
    expect(inner!.y + inner!.height).toBeLessThan(outer!.y + outer!.height);
    expect(inner!.branches).toHaveLength(1);
    expect(inner!.branches[0].y).toBeGreaterThan(inner!.y);
    expect(outer!.x).toBeGreaterThanOrEqual(0);
  });
});

describe("wrapSequenceText", () => {
  it("keeps every character and fits each line", () => {
    const text = "Authorization ヘッダーの Bearer トークンを検証する";
    const lines = wrapSequenceText(text, 120, "note");

    expect(lines.join("").replaceAll(" ", "")).toBe(text.replaceAll(" ", ""));
    lines.forEach((line) => {
      expect(measureSequenceText(line, "note")).toBeLessThanOrEqual(120);
    });
  });
});

/** 参加者5人の図で、離れた参加者どうしのメッセージを枠で囲む。 */
function createFramedDiagram(from: string, to: string): SequenceDiagram {
  let diagram: SequenceDiagram = sequenceDiagramTemplate;

  while (diagram.participants.length < 5) {
    diagram = addSequenceParticipant(diagram);
  }

  const withMessage = insertSequenceMessage(diagram, {
    fromParticipantId: from,
    label: "ok",
    toParticipantId: to,
  });
  const messageId = withMessage.messages.at(-1)?.id ?? "";

  return wrapSequenceItemsInFragment(withMessage, { itemIds: [messageId], kind: "loop" });
}

describe("fragment layout with three or more participants", () => {
  it.each([
    ["participant_1", "participant_3"],
    ["participant_4", "participant_2"],
    ["participant_1", "participant_5"],
    ["participant_5", "participant_5"],
  ])("covers both lifelines of a message from %s to %s", (from, to) => {
    const diagram = createFramedDiagram(from, to);
    const metrics = toMetrics(diagram);
    const box = metrics.fragmentBoxById.get("extension_1");
    const [fromX, toX] = [from, to].map((id) =>
      metrics.participantX.at(diagram.participants.findIndex((item) => item.id === id)),
    );

    expect(box).toBeDefined();
    expect(box!.x).toBeLessThan(Math.min(fromX!, toX!));
    expect(box!.x + box!.width).toBeGreaterThan(Math.max(fromX!, toX!));
  });
});
