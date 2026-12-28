import type { SequenceDiagram, SequenceNote } from "../model/sequence-diagram-types";
import type { SequenceNotePosition } from "../model/sequence-note-placement";
import type { ItemDragState } from "./sequence-canvas-drop";
import type { SequenceCanvasMetrics, SequenceNoteBox } from "./sequence-canvas-geometry";
import {
  describeNotePosition,
  toChangedNotePosition,
  toNotePositionAt,
  toNotePreviewBox,
  toResizedNotePosition,
} from "./sequence-note-position";

type Participant = SequenceDiagram["participants"][number];

/** ノートを横にドラッグしている途中の、離すと置かれる場所と、その見本の箱。 */
export type NoteMovePreview = {
  readonly box: SequenceNoteBox;
  /** 案内を出す場所。 */
  readonly pointer: { readonly x: number; readonly y: number };
  /** 置き場所が今と変わるときだけ持つ。 */
  readonly position: SequenceNotePosition | undefined;
  readonly positionLabel: string | undefined;
};

export type NoteResizeState = {
  readonly edge: "left" | "right";
  readonly noteId: string;
  readonly x: number;
};

/** ドラッグした分だけ動かしたノートの中心から、離すと置かれる場所を決める。 */
export function toNoteMovePreview({
  drag,
  metrics,
  note,
  participants,
}: {
  readonly drag: ItemDragState;
  readonly metrics: SequenceCanvasMetrics;
  readonly note: SequenceNote;
  readonly participants: readonly Participant[];
}): NoteMovePreview | undefined {
  const current = metrics.noteBoxById.get(note.id);

  if (current === undefined) {
    return undefined;
  }

  const centerX = current.x + current.width / 2 + drag.pointer.x - drag.startX;
  const target = toNotePositionAt({ centerX, metrics, note, participants });
  const position = toChangedNotePosition(note, target);
  const box =
    target === undefined
      ? current
      : { ...current, ...toNotePreviewBox({ metrics, note, participants, position: target }) };

  return {
    box: { ...box, y: current.y + drag.pointer.y - drag.startY },
    pointer: drag.pointer,
    position,
    positionLabel:
      position === undefined ? undefined : describeNotePosition(position, participants),
  };
}

export function toNoteResizePreview({
  metrics,
  note,
  participants,
  resize,
}: {
  readonly metrics: SequenceCanvasMetrics;
  readonly note: SequenceNote;
  readonly participants: readonly Participant[];
  readonly resize: NoteResizeState;
}): NoteMovePreview | undefined {
  const target = toResizedNotePosition({
    edge: resize.edge,
    metrics,
    note,
    participants,
    x: resize.x,
  });

  const current = metrics.noteBoxById.get(note.id);

  if (target === undefined || current === undefined) {
    return undefined;
  }

  const position = toChangedNotePosition(note, target);

  return {
    box: { ...current, ...toNotePreviewBox({ metrics, note, participants, position: target }) },
    pointer: { x: resize.x, y: current.y + current.height },
    position,
    positionLabel:
      position === undefined ? undefined : describeNotePosition(position, participants),
  };
}
