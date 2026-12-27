import { findSequenceNote } from "./sequence-extension";
import { moveSequenceItem, type SequenceDropTarget } from "./sequence-fragment-editing";
import type {
  SequenceDiagram,
  SequenceNote,
  SequenceNotePlacement,
} from "./sequence-diagram-types";

/**
 * ノートを置く場所。どの参加者の左・右・上か。
 * 上（over）のときだけ、secondParticipantId で2人目までまたがれる。
 */
export type SequenceNotePosition = {
  readonly notePlacement: SequenceNotePlacement;
  readonly participantId: string;
  readonly secondParticipantId?: string;
};

/**
 * ノートの置き場所（左・右・上と、対象の参加者）を変える。
 * target を渡したときは、上下の位置も同じ1回の変更で動かす。
 */
export function placeSequenceNote(
  diagram: SequenceDiagram,
  input: SequenceNotePosition & {
    readonly noteId: string;
    readonly target?: SequenceDropTarget;
  },
): SequenceDiagram {
  const note = findSequenceNote(diagram, input.noteId);
  const position = toCanonicalNotePosition(diagram, input);

  if (note === undefined || position === undefined) {
    return diagram;
  }

  const placed = isSameSequenceNotePosition(toSequenceNotePosition(note), position)
    ? diagram
    : {
        ...diagram,
        extensions: (diagram.extensions ?? []).map((extension) =>
          extension.id === note.id ? withNotePosition(note, position) : extension,
        ),
      };

  return input.target === undefined
    ? placed
    : moveSequenceItem(placed, { itemId: note.id, target: input.target });
}

/** ノートの今の置き場所。2人目が1人目と同じときや、左・右のときは2人目を持たない。 */
export function toSequenceNotePosition(note: SequenceNote): SequenceNotePosition {
  const notePlacement = note.notePlacement ?? "over";
  const second = note.secondParticipantId;

  return notePlacement === "over" && second !== undefined && second !== note.participantId
    ? { notePlacement, participantId: note.participantId, secondParticipantId: second }
    : { notePlacement, participantId: note.participantId };
}

export function isSameSequenceNotePosition(
  left: SequenceNotePosition,
  right: SequenceNotePosition,
): boolean {
  return (
    left.notePlacement === right.notePlacement &&
    left.participantId === right.participantId &&
    left.secondParticipantId === right.secondParticipantId
  );
}

/**
 * 図にない参加者を指す置き場所は受け付けない。
 * 2人にまたがるときは、左にいる参加者を1人目にそろえる。
 */
function toCanonicalNotePosition(
  diagram: SequenceDiagram,
  position: SequenceNotePosition,
): SequenceNotePosition | undefined {
  const orderById = new Map(
    diagram.participants.map((participant) => [participant.id, participant.order]),
  );
  const first = orderById.get(position.participantId);
  const secondId = position.secondParticipantId ?? position.participantId;
  const second = orderById.get(secondId);

  if (first === undefined || second === undefined) {
    return undefined;
  }

  if (position.notePlacement !== "over" || secondId === position.participantId) {
    return { notePlacement: position.notePlacement, participantId: position.participantId };
  }

  return first <= second
    ? {
        notePlacement: "over",
        participantId: position.participantId,
        secondParticipantId: secondId,
      }
    : {
        notePlacement: "over",
        participantId: secondId,
        secondParticipantId: position.participantId,
      };
}

function withNotePosition(note: SequenceNote, position: SequenceNotePosition): SequenceNote {
  const { secondParticipantId: _previous, ...rest } = note;

  return { ...rest, ...position };
}
