import type { SequenceExtension } from "../../../entities/flowchart";
import { notePadding, textLineHeight, type SequenceNoteBox } from "./sequence-canvas-geometry";
import type { GapConstraint } from "./sequence-canvas-layout";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { measureSequenceText, wrapSequenceText } from "./sequence-text-measure";

/** ノートの文字を折り返す幅の上限。 */
const noteMaxTextWidth = 260;
/** 生命線の左右に置くノートと、生命線との間隔。 */
const noteOffset = 28;
const noteClearance = 20;

export type NoteBoxWithoutY = Omit<SequenceNoteBox, "y">;

/** 左右に置くノートが隣の生命線に重ならないように、参加者の間隔に求める広さ。 */
export function toNoteConstraints(
  notes: readonly SequenceExtension[],
  indexById: ReadonlyMap<string, number>,
  participantCount: number,
): readonly GapConstraint[] {
  return notes.flatMap((note) => {
    const index = indexById.get(note.participantId) ?? 0;
    const distance = noteOffset + toNoteTextBox(note.label, noteMaxTextWidth).width + noteClearance;

    if (note.notePlacement === "right-of" && index < participantCount - 1) {
      return [{ distance, high: index + 1, low: index }];
    }

    if (note.notePlacement === "left-of" && index > 0) {
      return [{ distance, high: index, low: index - 1 }];
    }

    return [];
  });
}

/** ノートの大きさと横の位置。参加者の中心の位置（rawX）から決める。 */
export function toNoteBox(
  note: SequenceExtension,
  rawX: readonly number[],
  indexById: ReadonlyMap<string, number>,
): NoteBoxWithoutY {
  const firstIndex = indexById.get(note.participantId) ?? 0;
  const firstX = rawX[firstIndex] ?? 0;

  if (note.notePlacement === "left-of" || note.notePlacement === "right-of") {
    return toSideNoteBox(note, firstX);
  }

  const secondIndex = indexById.get(note.secondParticipantId ?? note.participantId) ?? firstIndex;

  return toOverNoteBox(note.label, firstX, rawX[secondIndex] ?? firstX);
}

function toSideNoteBox(note: SequenceExtension, lifelineX: number): NoteBoxWithoutY {
  const box = toNoteTextBox(note.label, noteMaxTextWidth);
  const x =
    note.notePlacement === "left-of" ? lifelineX - noteOffset - box.width : lifelineX + noteOffset;

  return { height: toNoteHeight(box.lines), lines: box.lines, width: box.width, x };
}

/** 参加者の上に置くノート。2人にまたがるときは、2人の生命線を覆う幅にする。 */
function toOverNoteBox(label: string, firstX: number, secondX: number): NoteBoxWithoutY {
  const span = Math.abs(secondX - firstX);
  const minWidth = span === 0 ? 100 : span + 112;
  const box = toNoteTextBox(label, Math.max(noteMaxTextWidth, minWidth - notePadding * 2));
  const width = Math.max(box.width, minWidth);

  return {
    height: toNoteHeight(box.lines),
    lines: box.lines,
    width,
    x: (firstX + secondX) / 2 - width / 2,
  };
}

function toNoteTextBox(
  label: string,
  wrapWidth: number,
): { readonly lines: readonly string[]; readonly width: number } {
  const lines = wrapSequenceText(label, wrapWidth, "note");
  const textWidth = Math.max(0, ...lines.map((line) => measureSequenceText(line, "note")));

  return { lines, width: textWidth + notePadding * 2 };
}

function toNoteHeight(lines: readonly string[]): number {
  return notePadding * 2 + lines.length * textLineHeight;
}

/** 行の位置が決まったあとで、ノートの縦の位置と、キャンバスの余白の分の横のずれを足す。 */
export function toPlacedNoteBoxes({
  fallbackY,
  noteBoxes,
  offset,
  rowTop,
  timelineLayout,
}: {
  readonly fallbackY: number;
  readonly noteBoxes: ReadonlyMap<string, NoteBoxWithoutY>;
  readonly offset: number;
  readonly rowTop: readonly number[];
  readonly timelineLayout: SequenceTimelineLayout;
}): ReadonlyMap<string, SequenceNoteBox> {
  return new Map(
    [...noteBoxes].map(([noteId, box]) => {
      const rowIndex = timelineLayout.noteRowIndexById.get(noteId) ?? 0;

      return [noteId, { ...box, x: box.x + offset, y: (rowTop[rowIndex] ?? fallbackY) + 14 }];
    }),
  );
}
