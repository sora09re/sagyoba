import { t } from "../../../../shared/lib/i18n";
import type { ReactNode } from "react";
import { commitSelectionLabel, readSelectionLabel } from "./sequence-canvas-actions";
import { DropHint } from "./sequence-drop-hint";
import { type InlineLayerProps, SelectionToolbars } from "./sequence-inline-selection";
import { toEditorPlacement } from "./sequence-inline-placement";
import { SequenceLabelEditor } from "./sequence-label-editor";
import type { SequenceCanvasSelection } from "./sequence-message-types";

/**
 * キャンバスの上に重ねる HTML。選んだものの操作の欄と、その場の編集欄を置く。
 * 参加者のものは、スクロールしても上に残す層（SequencePinnedHeader）に置く。
 */
export function SequenceInlineLayer(props: InlineLayerProps) {
  const { editing, metrics, selection } = props;

  return (
    <div
      aria-label={t("シーケンス図インライン編集")}
      className="sequence-inline-layer"
      style={{ height: metrics.height, width: metrics.width }}
    >
      {selection?.kind === "participant" ? undefined : <SelectionToolbars {...props} />}
      <DropHint
        drop={props.drop}
        notePosition={props.notePositionLabel}
        pointer={props.dropPointer}
      />
      {editing === undefined || editing.kind === "participant" ? undefined : (
        <SequenceLabelEditorFor {...props} editing={editing} />
      )}
    </div>
  );
}

export function SequenceLabelEditorFor(
  props: InlineLayerProps & { readonly editing: SequenceCanvasSelection },
): ReactNode {
  const { diagram, editing } = props;
  const value = readSelectionLabel(diagram, editing);
  const placement = toEditorPlacement(props, editing);

  if (value === undefined || placement === undefined) {
    return undefined;
  }

  return (
    <SequenceLabelEditor
      {...placement}
      key={`${editing.kind}:${editing.id}`}
      value={value}
      onCancel={props.onStopEditing}
      onCommit={(label) => {
        commitSelectionLabel(diagram, editing, label, props.actions);
      }}
    />
  );
}
