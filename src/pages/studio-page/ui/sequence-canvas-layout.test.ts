import { describe, expect, it } from "vite-plus/test";
import type { SequenceDiagram, SequenceExtension } from "../../../entities/flowchart";
import {
  addSequenceFragmentBranch,
  addSequenceParticipant,
  insertSequenceMessage,
  sequenceDiagramTemplate,
  wrapSequenceItemsInFragment,
} from "../../../entities/flowchart";
import {
  messageLineY,
  messageRowHeight,
  participantBoxMinWidth,
  textLineHeight,
} from "./sequence-canvas-geometry";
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

function withFirstMessageLabel(label: string): SequenceDiagram {
  const [first, ...rest] = sequenceDiagramTemplate.messages;

  return { ...sequenceDiagramTemplate, messages: [{ ...first, label }, ...rest] };
}

type FragmentLabels = { readonly branch: string; readonly tab: string };

/** メッセージを1つずつ、別の枠の区切りの下に置く。区切りの ID は、どの枠でも branch_1 になる。 */
function withFragments(labels: readonly [FragmentLabels, FragmentLabels]): SequenceDiagram {
  const [first, second] = sequenceDiagramTemplate.messages;

  return {
    ...sequenceDiagramTemplate,
    extensions: labels.map(({ branch, tab }, index) => ({
      branches: [{ id: "branch_1", label: branch }],
      id: `extension_${index + 1}`,
      kind: "alt",
      label: tab,
      order: index + 1,
      participantId: "participant_1",
    })),
    messages: [
      { ...first, parentId: "extension_1", sectionId: "branch_1" },
      { ...second, parentId: "extension_2", sectionId: "branch_1" },
    ],
  };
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

describe("改行した文字のシーケンス図の配置", () => {
  it("メッセージの行を、上の文字の行の数だけ高くし、線は行の下から同じ高さに引く", () => {
    const one = toMetrics(withFirstMessageLabel("送信する"));
    const three = toMetrics(withFirstMessageLabel("入力を\n確かめて\n送信する"));
    const extra = textLineHeight * 2;

    expect(three.rowHeight).toEqual([messageRowHeight + extra, messageRowHeight]);
    expect(messageLineY(three, 0)).toBe(messageLineY(one, 0) + extra);
    // 次の行は、その分だけ下へずれる。
    expect(messageLineY(three, 1)).toBe(messageLineY(one, 1) + extra);
  });

  it("参加者の間隔は、いちばん長い行の幅で決める", () => {
    expect(toGap(withFirstMessageLabel(`送信\n${longLabel}`))).toBe(
      toGap(withFirstMessageLabel(longLabel)),
    );
  });

  it("参加者の箱を、いちばん行の多い名前に合わせて高くし、下の図をその分ずらす", () => {
    const [client, server] = sequenceDiagramTemplate.participants;
    const one = toMetrics(sequenceDiagramTemplate);
    const three = toMetrics({
      ...sequenceDiagramTemplate,
      participants: [client, { ...server, label: "認証\nサーバー\n本番" }],
    });
    const extra = three.participantBoxHeight - one.participantBoxHeight;

    expect(extra).toBe(textLineHeight * 2);
    expect(three.lifelineStartY).toBe(one.lifelineStartY + extra);
    expect(messageLineY(three, 0)).toBe(messageLineY(one, 0) + extra);
    expect(three.height).toBe(one.height + extra * 2);
  });

  it("枠の見出しと区切りの行を、それぞれの文字の行の数だけ高くする", () => {
    const oneLine = { branch: "在庫なし", tab: "在庫あり" };
    const one = toMetrics(withFragments([oneLine, oneLine]));
    const lines = toMetrics(
      withFragments([{ branch: "在庫\nなし\n予約", tab: "在庫\nあり" }, oneLine]),
    );
    const [startHeight = 0, emptyHeight, branchHeight = 0, ...others] = one.rowHeight;

    expect(lines.rowHeight).toEqual([
      startHeight + textLineHeight,
      emptyHeight,
      branchHeight + textLineHeight * 2,
      ...others,
    ]);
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
  it("改行で行を分け、何も書いていない行も残す", () => {
    expect(wrapSequenceText("注文を\n\n確かめる", 400, "note")).toEqual(["注文を", "", "確かめる"]);
  });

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
