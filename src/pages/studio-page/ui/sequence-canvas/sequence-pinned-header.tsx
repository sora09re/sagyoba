import { t } from "../../../../shared/lib/i18n";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import {
  participantBoxHeight,
  participantCenterX,
  participantTopY,
  participantWidthAt,
} from "./sequence-canvas-geometry";
import { SequenceLabelEditorFor } from "./sequence-canvas-inline-layer";
import { SequenceParticipants } from "./sequence-canvas-svg";
import { type InlineLayerProps, SelectionToolbars } from "./sequence-inline-selection";
import type { SequenceCanvasPointerHandlers } from "./sequence-message-types";

/** 参加者の箱の下に、少しすき間を空けた高さ。 */
const pinnedHeaderHeight = participantTopY + participantBoxHeight + 10;

/**
 * 下へスクロールしても、参加者の名前を上に残す層。
 * 参加者の追加ボタン・操作の欄・編集欄も、名前と一緒に残す。
 * 一番上を見ている間は、図の中の参加者がそのまま見えるので、名前は重ねて描かない。
 */
export function SequencePinnedHeader({
  handlers,
  isScrolled,
  ...props
}: InlineLayerProps & {
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly isScrolled: boolean;
}): ReactNode {
  const { editing, metrics, participants, selectedItems, selection } = props;

  return (
    <div className="sequence-pinned-header">
      {isScrolled ? (
        <div className="sequence-pinned-participants" style={{ height: pinnedHeaderHeight }}>
          <svg
            aria-hidden="true"
            className="sequence-diagram-svg"
            height={pinnedHeaderHeight}
            width={metrics.width}
          >
            <rect
              className="sequence-canvas-background"
              height={pinnedHeaderHeight}
              width={metrics.width}
              onClick={() => {
                handlers.onSelect();
              }}
            />
            <SequenceParticipants
              handlers={handlers}
              metrics={metrics}
              participants={participants}
              placement="top"
              selection={selectedItems}
            />
          </svg>
        </div>
      ) : undefined}
      <AddParticipantButton {...props} />
      {selection?.kind === "participant" ? <SelectionToolbars {...props} /> : undefined}
      {editing?.kind === "participant" ? (
        <SequenceLabelEditorFor {...props} editing={editing} />
      ) : undefined}
    </div>
  );
}

function AddParticipantButton({
  metrics,
  participants,
  onAddParticipant,
}: Pick<InlineLayerProps, "metrics" | "onAddParticipant" | "participants">): ReactNode {
  const lastIndex = participants.length - 1;

  return (
    <button
      aria-label={t("参加者を追加")}
      className="sequence-inline-control sequence-add-participant-button"
      style={{
        left:
          participantCenterX(metrics, lastIndex) + participantWidthAt(metrics, lastIndex) / 2 + 16,
        top: participantTopY + participantBoxHeight / 2 - 14,
      }}
      title={t("参加者を追加")}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onAddParticipant();
      }}
    >
      <Plus size={16} />
    </button>
  );
}
