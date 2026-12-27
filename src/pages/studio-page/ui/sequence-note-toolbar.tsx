import { t } from "../../../shared/lib/i18n";
import type { ReactNode } from "react";
import type { SequenceDiagram, SequenceNote } from "../../../entities/sequence-diagram";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import { notePlacementButtons, placeNoteAt } from "./sequence-note-placements";
import {
  EditAndRemoveButtons,
  SelectionToolbar,
  type ToolbarPosition,
} from "./sequence-inline-controls";

/**
 * ノートの欄。左・上・右のボタンで置き方を変える。
 * 対象の参加者を変えるときはノートを横にドラッグし、またがる幅は左右の端のつまみで変える。
 */
export function NoteSelectionToolbar({
  actions,
  note,
  participants,
  position,
  onEdit,
}: {
  readonly actions: SequenceCanvasActions;
  readonly note: SequenceNote;
  readonly participants: readonly SequenceDiagram["participants"][number][];
  readonly position: ToolbarPosition;
  readonly onEdit: () => void;
}) {
  const current = note.notePlacement ?? "over";

  return (
    <SelectionToolbar ariaLabel={t("ノートの操作")} position={position}>
      {notePlacementButtons.map((button) => (
        <PressedIconButton
          ariaLabel={button.label}
          isPressed={current === button.placement}
          key={button.placement}
          onClick={() => {
            placeNoteAt({ actions, note, participants, placement: button.placement });
          }}
        >
          {button.icon}
        </PressedIconButton>
      ))}
      <span aria-hidden="true" className="sequence-selection-toolbar-divider" />
      <EditAndRemoveButtons
        label={t("ノート")}
        onEdit={onEdit}
        onRemove={() => {
          actions.onRemoveNote(note.id);
        }}
      />
    </SelectionToolbar>
  );
}

/** 今の状態を押したままの見た目で示す、切り替えのボタン。 */
function PressedIconButton({
  ariaLabel,
  children,
  isPressed,
  onClick,
}: {
  readonly ariaLabel: string;
  readonly children: ReactNode;
  readonly isPressed: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      aria-label={ariaLabel}
      aria-pressed={isPressed}
      className="sequence-inline-icon-button"
      title={ariaLabel}
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
