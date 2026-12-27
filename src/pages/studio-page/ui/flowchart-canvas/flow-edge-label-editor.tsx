import { Trash2 } from "lucide-react";
import type { ChangeEventHandler, FocusEvent, FocusEventHandler, SyntheticEvent } from "react";
import type { EdgeDisplayLine } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { commitOnEnter } from "../common/inline-input-keyboard";
import { LabelTextarea } from "../common/label-textarea";
import { toLineCount } from "../common/line-count";
import { useCommitDraft } from "../common/use-commit-draft";
import { isTypingKey } from "../common/typing-key";

const noEdgeLabel = undefined;

type EdgeLabelEditorProps = {
  readonly allowsLineBreaks?: boolean;
  readonly displayLines: readonly EdgeDisplayLine[];
  readonly edgeId: string;
  readonly label: string;
  readonly onChangeLabel: (edgeId: string, label: string) => void;
  readonly onRemove: (edgeId: string) => void;
  readonly selected: boolean;
};

/** 線の名前。選んでいるあいだは、名前を書き換える欄と、線を消すボタンにする。 */
export function EdgeLabelEditor({
  allowsLineBreaks = false,
  displayLines,
  edgeId,
  label,
  onChangeLabel,
  onRemove,
  selected,
}: EdgeLabelEditorProps) {
  if (!selected && displayLines.every((line) => line.text.trim() === "")) {
    return noEdgeLabel;
  }

  if (!selected) {
    return <FlowEdgeDisplayLabel lines={displayLines} />;
  }

  return (
    <SelectedEdgeLabel
      allowsLineBreaks={allowsLineBreaks}
      edgeId={edgeId}
      label={label}
      onChangeLabel={onChangeLabel}
      onRemove={onRemove}
    />
  );
}

function SelectedEdgeLabel({
  allowsLineBreaks,
  edgeId,
  label,
  onChangeLabel,
  onRemove,
}: Omit<EdgeLabelEditorProps, "displayLines" | "selected"> & {
  readonly allowsLineBreaks: boolean;
}) {
  const { commit, onChange, text } = useCommitDraft({
    syncKey: edgeId,
    value: label,
    onCommit: (nextLabel) => {
      onChangeLabel(edgeId, nextLabel);
    },
  });

  const commitOnLeave = ({ currentTarget, relatedTarget }: FocusEvent) => {
    if (currentTarget.parentElement?.contains(relatedTarget) !== true) commit();
  };

  return (
    <fieldset className="flow-edge-editor">
      <EdgeLabelField
        allowsLineBreaks={allowsLineBreaks}
        value={text}
        onBlur={commitOnLeave}
        onChange={onChange}
      />
      <EdgeDeleteButton edgeId={edgeId} onBlur={commitOnLeave} onRemove={onRemove} />
    </fieldset>
  );
}

type EdgeLabelFieldProps = {
  readonly allowsLineBreaks: boolean;
  readonly value: string;
  readonly onBlur: FocusEventHandler;
  readonly onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
};

function EdgeLabelField({ allowsLineBreaks, ...inputProps }: EdgeLabelFieldProps) {
  const fieldProps = {
    ...inputProps,
    "aria-label": t("接続ラベル"),
    className: "flow-edge-input nodrag nopan",
    placeholder: t("ラベル"),
    onClick: stopReactFlowEvent,
    onMouseDown: stopReactFlowEvent,
    onPointerDown: stopReactFlowEvent,
  };

  if (allowsLineBreaks) {
    return (
      <LabelTextarea
        {...fieldProps}
        lineCount={toLineCount(inputProps.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          commitOnEnter(event);
        }}
      />
    );
  }

  return (
    <input
      {...fieldProps}
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === "Enter" && !isTypingKey(event.nativeEvent)) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function EdgeDeleteButton({
  edgeId,
  onBlur,
  onRemove,
}: {
  readonly edgeId: string;
  readonly onBlur: FocusEventHandler;
  readonly onRemove: (edgeId: string) => void;
}) {
  return (
    <button
      aria-label={t("接続を削除")}
      className="flow-edge-delete nodrag nopan"
      type="button"
      onBlur={onBlur}
      onClick={(event) => {
        event.stopPropagation();
        onRemove(edgeId);
      }}
      onMouseDown={stopReactFlowEvent}
      onPointerDown={stopReactFlowEvent}
    >
      <Trash2 size={14} />
    </button>
  );
}

function stopReactFlowEvent(event: SyntheticEvent) {
  event.stopPropagation();
}

/** 矢印のラベル。C4 の技術は説明の次の行に、小さめの文字で書く。 */
function FlowEdgeDisplayLabel({ lines }: { readonly lines: readonly EdgeDisplayLine[] }) {
  return (
    <span className="flow-edge-label">
      {lines.map(({ kind, text }, index) => (
        <span
          key={`${String(index)}:${text}`}
          className={`flow-edge-label-line flow-edge-label-${kind}`}
        >
          {text}
        </span>
      ))}
    </span>
  );
}
