import { t } from "../../../shared/lib/i18n";
import {
  isSameSequenceNotePosition,
  type SequenceNotePosition,
  toSequenceNotePosition,
} from "../model/sequence-note-placement";
import type { SequenceDiagram, SequenceNote } from "../model/sequence-diagram-types";
import { participantCenterX, type SequenceCanvasMetrics } from "./sequence-canvas-geometry";
import { type NoteBoxWithoutY, toNoteBox } from "./sequence-note-layout";

type Participant = SequenceDiagram["participants"][number];

/**
 * ノートを横にドラッグしたときの置き場所。置ける場所（各参加者の左・上・右）のうち、
 * ドラッグしたノートの中心に、置いたときの中心が一番近い場所を選ぶ。
 * 動かす前の場所の中心はドラッグを始めた中心と同じなので、少し動かしただけでは変わらない。
 * 2人以上にまたがるノートは、またがる人数を保ったまま左右にずらす。
 */
export function toNotePositionAt({
  centerX,
  metrics,
  note,
  participants,
}: {
  readonly centerX: number;
  readonly metrics: SequenceCanvasMetrics;
  readonly note: SequenceNote;
  readonly participants: readonly Participant[];
}): SequenceNotePosition | undefined {
  const span = toParticipantSpan(note, participants);

  if (span === undefined) {
    return undefined;
  }

  // 今の場所を先に比べ、同じ近さの場所があっても今の場所を残す。
  const candidates = [
    toSequenceNotePosition(note),
    ...toCandidatePositions(participants, span.last - span.first),
  ];
  let best: SequenceNotePosition | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;

  candidates.forEach((position) => {
    const box = toNotePreviewBox({ metrics, note, participants, position });
    const distance = Math.abs(box.x + box.width / 2 - centerX);

    if (distance < bestDistance) {
      best = position;
      bestDistance = distance;
    }
  });

  return best;
}

/** 置ける場所。1人のノートは各参加者の左・上・右、またがるノートは同じ人数の上。 */
function toCandidatePositions(
  participants: readonly Participant[],
  size: number,
): readonly SequenceNotePosition[] {
  if (size > 0) {
    return participants
      .slice(0, Math.max(0, participants.length - size))
      .flatMap((_, first) => toOverPosition(participants, first, first + size) ?? []);
  }

  return participants.flatMap((participant) =>
    (["left-of", "over", "right-of"] as const).map((notePlacement) => ({
      notePlacement,
      participantId: participant.id,
    })),
  );
}

/**
 * 上に置いたノートの左端か右端をドラッグしたときの置き場所。
 * 端を一番近い生命線に合わせ、反対の端を越えたときは1人の上に戻す。
 */
export function toResizedNotePosition({
  edge,
  metrics,
  note,
  participants,
  x,
}: {
  readonly edge: "left" | "right";
  readonly metrics: SequenceCanvasMetrics;
  readonly note: SequenceNote;
  readonly participants: readonly Participant[];
  readonly x: number;
}): SequenceNotePosition | undefined {
  const span = toParticipantSpan(note, participants);

  if (span === undefined) {
    return undefined;
  }

  const nearest = findNearestIndex(metrics, participants.length, x);
  const first = edge === "left" ? Math.min(nearest, span.last) : span.first;
  const last = edge === "right" ? Math.max(nearest, span.first) : span.last;

  return toOverPosition(participants, first, last);
}

/** ノートが今またがっている参加者の、左端と右端の番号。 */
function toParticipantSpan(
  note: SequenceNote,
  participants: readonly Participant[],
): { readonly first: number; readonly last: number } | undefined {
  const position = toSequenceNotePosition(note);
  const first = participants.findIndex((participant) => participant.id === position.participantId);
  const second = participants.findIndex(
    (participant) => participant.id === (position.secondParticipantId ?? position.participantId),
  );

  return first < 0 || second < 0
    ? undefined
    : { first: Math.min(first, second), last: Math.max(first, second) };
}

/** 置き場所を変えたノートの、キャンバス上の大きさと横の位置。 */
export function toNotePreviewBox({
  metrics,
  note,
  participants,
  position,
}: {
  readonly metrics: SequenceCanvasMetrics;
  readonly note: SequenceNote;
  readonly participants: readonly Participant[];
  readonly position: SequenceNotePosition;
}): NoteBoxWithoutY {
  const indexById = new Map(participants.map((participant, index) => [participant.id, index]));
  const { secondParticipantId: _previous, ...rest } = note;

  return toNoteBox({ ...rest, ...position }, metrics.participantX, indexById);
}

/** 置き場所を、案内に出す短い言葉にする。 */
export function describeNotePosition(
  position: SequenceNotePosition,
  participants: readonly Participant[],
): string {
  const labelOf = (id: string) =>
    participants.find((participant) => participant.id === id)?.label ?? id;
  const first = labelOf(position.participantId);

  if (position.notePlacement === "left-of") {
    return t("{0} の左", first);
  }

  if (position.notePlacement === "right-of") {
    return t("{0} の右", first);
  }

  return position.secondParticipantId === undefined
    ? t("{0} の上", first)
    : t("{0}〜{1} の上", first, labelOf(position.secondParticipantId));
}

/** 置き場所が今と変わるときだけ返す。 */
export function toChangedNotePosition(
  note: SequenceNote,
  position: SequenceNotePosition | undefined,
): SequenceNotePosition | undefined {
  return position === undefined ||
    isSameSequenceNotePosition(toSequenceNotePosition(note), position)
    ? undefined
    : position;
}

/**
 * ノートを、左・上・右に置き直す（選んだときの欄のボタン）。
 * またがるノートを左に置くときは左端の参加者、右に置くときは右端の参加者を対象にする。
 */
export function toSwitchedNotePosition(
  note: SequenceNote,
  participants: readonly Participant[],
  notePlacement: SequenceNotePosition["notePlacement"],
): SequenceNotePosition | undefined {
  const span = toParticipantSpan(note, participants);

  if (span === undefined) {
    return undefined;
  }

  if (notePlacement === "over") {
    const current = toSequenceNotePosition(note);

    return current.notePlacement === "over" ? current : toOverPosition(participants, span.first);
  }

  const participant = participants[notePlacement === "left-of" ? span.first : span.last];

  return participant === undefined ? undefined : { notePlacement, participantId: participant.id };
}

function toOverPosition(
  participants: readonly Participant[],
  first: number,
  last = first,
): SequenceNotePosition | undefined {
  const firstParticipant = participants[first];
  const lastParticipant = participants[last];

  if (firstParticipant === undefined || lastParticipant === undefined) {
    return undefined;
  }

  return first === last
    ? { notePlacement: "over", participantId: firstParticipant.id }
    : {
        notePlacement: "over",
        participantId: firstParticipant.id,
        secondParticipantId: lastParticipant.id,
      };
}

function findNearestIndex(metrics: SequenceCanvasMetrics, count: number, x: number): number {
  let nearest = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (let index = 0; index < count; index += 1) {
    const distance = Math.abs(participantCenterX(metrics, index) - x);

    if (distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  }

  return nearest;
}
