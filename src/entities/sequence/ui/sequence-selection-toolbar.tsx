import { t } from "../../../shared/lib/i18n";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import {
  resolveSequenceParticipantKind,
  sequenceParticipantKinds,
} from "../model/sequence-participant-kinds";
import { sequenceArrowTypes, toSequenceArrowType } from "../model/sequence-arrow-types";
import type { SequenceDiagram } from "../model/sequence-diagram-types";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import {
  EditAndRemoveButtons,
  InlineIconButton,
  SelectionToolbar,
  type ToolbarPosition,
} from "./sequence-inline-controls";

export { NoteSelectionToolbar } from "./sequence-note-toolbar";

/** 枠の中では、同じ区切りの中で上下に入れ替える。 */
export function MessageSelectionToolbar({
  actions,
  isFirst,
  isLast,
  message,
  position,
  onEdit,
}: {
  readonly actions: SequenceCanvasActions;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly message: SequenceDiagram["messages"][number];
  readonly position: ToolbarPosition;
  readonly onEdit: () => void;
}) {
  return (
    <SelectionToolbar ariaLabel={t("メッセージの操作")} position={position}>
      <select
        aria-label={t("矢印の種類")}
        className="sequence-inline-select sequence-inline-type-select"
        value={message.type}
        onChange={(event) => {
          const type = toSequenceArrowType(event.currentTarget.value);

          if (type !== undefined) {
            actions.onChangeMessage(message.id, { ...message, type });
          }
        }}
      >
        {sequenceArrowTypes.map((arrowType) => (
          <option key={arrowType.id} value={arrowType.id}>
            {arrowType.label}
          </option>
        ))}
      </select>
      <InlineIconButton
        ariaLabel={t("メッセージを上へ移動")}
        disabled={isFirst}
        onClick={() => {
          actions.onMoveMessage(message.id, "up");
        }}
      >
        <ArrowUp size={14} />
      </InlineIconButton>
      <InlineIconButton
        ariaLabel={t("メッセージを下へ移動")}
        disabled={isLast}
        onClick={() => {
          actions.onMoveMessage(message.id, "down");
        }}
      >
        <ArrowDown size={14} />
      </InlineIconButton>
      <EditAndRemoveButtons
        label={t("メッセージ")}
        onEdit={onEdit}
        onRemove={() => {
          actions.onRemoveMessage(message.id);
        }}
      />
    </SelectionToolbar>
  );
}

export function ParticipantSelectionToolbar({
  actions,
  canRemove,
  isFirst,
  isLast,
  participant,
  position,
  onEdit,
}: {
  readonly actions: SequenceCanvasActions;
  readonly canRemove: boolean;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly participant: SequenceDiagram["participants"][number];
  readonly position: ToolbarPosition;
  readonly onEdit: () => void;
}) {
  return (
    <SelectionToolbar ariaLabel={t("参加者の操作")} position={position}>
      <InlineIconButton
        ariaLabel={t("参加者を左へ移動")}
        disabled={isFirst}
        onClick={() => {
          actions.onMoveParticipant(participant.id, "left");
        }}
      >
        <ArrowLeft size={14} />
      </InlineIconButton>
      <InlineIconButton
        ariaLabel={t("参加者を右へ移動")}
        disabled={isLast}
        onClick={() => {
          actions.onMoveParticipant(participant.id, "right");
        }}
      >
        <ArrowRight size={14} />
      </InlineIconButton>
      <select
        aria-label={t("参加者の種類")}
        className="sequence-inline-select"
        value={resolveSequenceParticipantKind(participant.kind).id}
        onChange={(event) => {
          const kind = sequenceParticipantKinds.find(
            (candidate) => candidate.id === event.currentTarget.value,
          );

          if (kind !== undefined) {
            actions.onChangeParticipantKind(participant.id, kind.id);
          }
        }}
      >
        {sequenceParticipantKinds.map((kind) => (
          <option key={kind.id} value={kind.id}>
            {kind.label}
          </option>
        ))}
      </select>
      <EditAndRemoveButtons
        canRemove={canRemove}
        label={t("参加者")}
        removeHint={t("参加者は2人より少なくできません")}
        onEdit={onEdit}
        onRemove={() => {
          actions.onRemoveParticipant(participant.id);
        }}
      />
    </SelectionToolbar>
  );
}
