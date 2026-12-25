import {
  resolveSequenceParticipantKind,
  type SequenceDiagram,
  type SequenceExtension,
} from "../../../entities/flowchart";
import {
  participantBoxMinHeight,
  participantBoxMinWidth,
  participantTopY,
  selfMessageLabelInset,
  selfMessageWidth,
  toExtraLinesHeight,
  type SequenceCanvasMetrics,
} from "./sequence-canvas-geometry";
import { toFragmentBoxes, toFragmentSpans } from "./sequence-fragment-layout";
import { toCumulativePositions, toSequenceRows } from "./sequence-canvas-rows";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { toNoteBox, toNoteConstraints, toPlacedNoteBoxes } from "./sequence-note-layout";
import { toMessageFrameSpan, toMessageLabelSpan } from "./sequence-message-span";
import { measureSequenceText } from "./sequence-text-measure";

type Participant = SequenceDiagram["participants"][number];
type Message = SequenceDiagram["messages"][number];

/** 隣り合う参加者の中心の間隔の最小値。 */
const minParticipantGap = 200;
/** 隣り合う参加者の箱どうしのすき間の最小値。 */
const participantSpacing = 40;
const messageLabelPadding = 32;
const canvasMargin = 40;
/** 最後の参加者の右に置く「参加者を追加」ボタンの場所。 */
const addParticipantSpace = 64;
/** 参加者の箱の下から、最初の行までのすき間。 */
const messageStartGap = 30;
const bottomGap = 24;
const bottomPadding = 28;

/** 文字の長さに合わせて参加者の幅と位置、行の高さ、ノートの大きさを決める。 */
export function createSequenceCanvasMetrics({
  extensions,
  messages,
  participants,
  timelineLayout,
}: {
  readonly extensions: readonly SequenceExtension[];
  readonly messages: readonly Message[];
  readonly participants: readonly Participant[];
  readonly timelineLayout: SequenceTimelineLayout;
}): SequenceCanvasMetrics {
  const indexById = new Map(participants.map((participant, index) => [participant.id, index]));
  const notes = extensions.filter((extension) => extension.kind === "note");
  const participantWidth = participants.map((participant) => toParticipantBoxWidth(participant));
  const gaps = toParticipantGaps(participantWidth, [
    ...toMessageConstraints(messages, indexById),
    ...toNoteConstraints(notes, indexById, participants.length),
  ]);
  const rawX = toCumulativePositions(gaps);
  const rawNoteBoxes = new Map(
    notes.map((note) => [note.id, toNoteBox(note, rawX, indexById)] as const),
  );
  const rawNoteSpans = new Map(
    [...rawNoteBoxes].map(([id, box]) => [id, { left: box.x, right: box.x + box.width }] as const),
  );
  const fragmentSpans = toFragmentSpans(timelineLayout.tree, {
    messageSpan: (message) => toMessageFrameSpan(message, rawX, indexById),
    noteSpan: (noteId) => rawNoteSpans.get(noteId),
    participantX: (participantId) => rawX[indexById.get(participantId) ?? 0] ?? 0,
  });
  const extents = toHorizontalExtents({
    indexById,
    messages,
    spans: [...rawNoteSpans.values(), ...fragmentSpans.values()],
    participantWidth,
    rawX,
  });
  const offset = canvasMargin - extents.left;
  const participantBoxHeight = toParticipantBoxHeight(participants);
  const lifelineStartY = participantTopY + participantBoxHeight;
  const messageStartY = lifelineStartY + messageStartGap;
  const rows = toSequenceRows({
    extensions,
    messages,
    noteBoxes: rawNoteBoxes,
    timelineRows: timelineLayout.rows,
    top: messageStartY,
  });
  const rowTop = (row: number) => rows.rowTop[row] ?? rows.bottom;
  const bottomParticipantY = rows.bottom + bottomGap;

  return {
    bottomParticipantY,
    height: bottomParticipantY + participantBoxHeight + bottomPadding,
    lifelineEndY: bottomParticipantY,
    lifelineStartY,
    fragmentBoxById: toFragmentBoxes({
      containers: timelineLayout.containers,
      extensions,
      offset,
      rowBottom: (row) => rowTop(row) + (rows.rowHeight[row] ?? 0),
      rowTop,
      spans: fragmentSpans,
    }),
    messageStartY,
    noteBoxById: toPlacedNoteBoxes({
      fallbackY: messageStartY,
      noteBoxes: rawNoteBoxes,
      offset,
      rowTop: rows.rowTop,
      timelineLayout,
    }),
    participantBoxHeight,
    participantWidth,
    participantX: rawX.map((x) => x + offset),
    rowHeight: rows.rowHeight,
    rowTop: rows.rowTop,
    width: Math.ceil(extents.right - extents.left + canvasMargin * 2),
  };
}

/** 参加者の名前の欄の左端（箱の左端から）と右の余白。アイコンのある種類は左を空ける。 */
export function toParticipantLabelInsets(participant: Participant): {
  readonly left: number;
  readonly right: number;
} {
  return resolveSequenceParticipantKind(participant.kind).id === "participant"
    ? { left: 12, right: 12 }
    : { left: 58, right: 12 };
}

function toParticipantBoxWidth(participant: Participant): number {
  const insets = toParticipantLabelInsets(participant);

  return Math.max(
    participantBoxMinWidth,
    measureSequenceText(participant.label, "participant") + insets.left + insets.right,
  );
}

/** いちばん行の多い名前が、1行のときと同じ余白で収まる高さ。 */
function toParticipantBoxHeight(participants: readonly Participant[]): number {
  return (
    participantBoxMinHeight +
    Math.max(0, ...participants.map((participant) => toExtraLinesHeight(participant.label)))
  );
}

export type GapConstraint = {
  readonly distance: number;
  readonly high: number;
  readonly low: number;
};

function toMessageConstraints(
  messages: readonly Message[],
  indexById: ReadonlyMap<string, number>,
): readonly GapConstraint[] {
  return messages.flatMap((message) => {
    const from = indexById.get(message.fromParticipantId) ?? 0;
    const to = indexById.get(message.toParticipantId) ?? from;
    const labelWidth = measureSequenceText(message.label, "message");

    if (from === to) {
      return [
        {
          distance: Math.max(selfMessageWidth, selfMessageLabelInset + labelWidth) + 24,
          high: from + 1,
          low: from,
        },
      ];
    }

    return [
      {
        distance: labelWidth + messageLabelPadding,
        high: Math.max(from, to),
        low: Math.min(from, to),
      },
    ];
  });
}

/** 隣り合う参加者の中心の間隔を、名前の幅と、間に書く文字の幅が収まるように広げる。 */
function toParticipantGaps(
  participantWidth: readonly number[],
  constraints: readonly GapConstraint[],
): readonly number[] {
  const gaps = participantWidth
    .slice(1)
    .map((width, index) =>
      Math.max(
        minParticipantGap,
        (participantWidth[index] ?? 0) / 2 + width / 2 + participantSpacing,
      ),
    );

  constraints
    .filter((constraint) => constraint.high <= gaps.length && constraint.low < constraint.high)
    .toSorted((left, right) => left.high - left.low - (right.high - right.low))
    .forEach((constraint) => {
      const current = gaps
        .slice(constraint.low, constraint.high)
        .reduce((total, gap) => total + gap, 0);

      if (current < constraint.distance) {
        gaps[constraint.high - 1] =
          (gaps[constraint.high - 1] ?? 0) + constraint.distance - current;
      }
    });

  return gaps;
}

function toHorizontalExtents({
  indexById,
  messages,
  participantWidth,
  rawX,
  spans: extraSpans,
}: {
  readonly indexById: ReadonlyMap<string, number>;
  readonly messages: readonly Message[];
  readonly spans: readonly { readonly left: number; readonly right: number }[];
  readonly participantWidth: readonly number[];
  readonly rawX: readonly number[];
}): { readonly left: number; readonly right: number } {
  const lastIndex = rawX.length - 1;
  const spans = [
    ...rawX.map((x, index) => toCenteredSpan(x, participantWidth[index] ?? 0)),
    {
      left: 0,
      right: (rawX[lastIndex] ?? 0) + (participantWidth[lastIndex] ?? 0) / 2 + addParticipantSpace,
    },
    ...extraSpans,
    ...messages.map((message) => toMessageLabelSpan(message, rawX, indexById)),
  ];

  return {
    left: Math.min(...spans.map((span) => span.left)),
    right: Math.max(...spans.map((span) => span.right)),
  };
}

function toCenteredSpan(center: number, width: number) {
  return { left: center - width / 2, right: center + width / 2 };
}
