import { AlignCenterVertical, ArrowLeftFromLine, ArrowRightFromLine } from "lucide-react";
import type { ReactNode } from "react";
import type {
  SequenceDiagram,
  SequenceNote,
  SequenceNotePlacement,
} from "../../../entities/sequence-diagram";
import { t } from "../../../shared/lib/i18n";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import { toChangedNotePosition, toSwitchedNotePosition } from "./sequence-note-position";

/** ノートの置き方の選択肢。 */
export const notePlacementButtons = [
  { icon: <ArrowLeftFromLine size={14} />, label: t("参加者の左に置く"), placement: "left-of" },
  { icon: <AlignCenterVertical size={14} />, label: t("参加者の上に置く"), placement: "over" },
  { icon: <ArrowRightFromLine size={14} />, label: t("参加者の右に置く"), placement: "right-of" },
] as const satisfies readonly {
  readonly icon: ReactNode;
  readonly label: string;
  readonly placement: SequenceNotePlacement;
}[];

export function placeNoteAt({
  actions,
  note,
  participants,
  placement,
}: {
  readonly actions: SequenceCanvasActions;
  readonly note: SequenceNote;
  readonly participants: readonly SequenceDiagram["participants"][number][];
  readonly placement: SequenceNotePlacement;
}): void {
  const next = toChangedNotePosition(note, toSwitchedNotePosition(note, participants, placement));

  if (next !== undefined) {
    actions.onPlaceNote(note.id, next);
  }
}
