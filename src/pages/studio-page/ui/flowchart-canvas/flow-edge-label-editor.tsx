import { Trash2 } from "lucide-react";
import {
  useRef,
  useState,
  type ChangeEventHandler,
  type DOMAttributes,
  type SyntheticEvent,
} from "react";
import type { EdgeDisplayLine } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { commitOnEnter } from "../common/inline-input-keyboard";
import { LabelTextarea } from "../common/label-textarea";
import { toLineCount } from "../common/line-count";

const noEdgeLabel = undefined;

type EdgeLabelDraftState = {
  readonly edgeId: string;
  readonly isComposing: boolean;
  readonly label: string;
  /** 書き始めたときの、保存された名前。元に戻したときなどに変わったら、下書きを捨てる。 */
  readonly savedLabel: string;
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
}: {
  readonly allowsLineBreaks?: boolean;
  readonly displayLines: readonly EdgeDisplayLine[];
  readonly edgeId: string;
  readonly label: string;
  readonly onChangeLabel: (edgeId: string, label: string) => void;
  readonly onRemove: (edgeId: string) => void;
  readonly selected: boolean;
}) {
  const editorRef = useRef<HTMLFieldSetElement>(null);
  const [draftState, setDraftState] = useState<EdgeLabelDraftState>({
    edgeId,
    isComposing: false,
    label,
    savedLabel: label,
  });
  const currentDraftState =
    draftState.edgeId === edgeId && draftState.savedLabel === label
      ? draftState
      : { edgeId, isComposing: false, label, savedLabel: label };
  const draftLabel = currentDraftState.label;

  if (!selected && displayLines.every((line) => line.text.trim() === "")) {
    return noEdgeLabel;
  }

  if (!selected) {
    return <FlowEdgeDisplayLabel lines={displayLines} />;
  }

  return (
    <fieldset ref={editorRef} className="flow-edge-editor">
      <EdgeLabelField
        allowsLineBreaks={allowsLineBreaks}
        isComposing={currentDraftState.isComposing}
        value={draftLabel}
        onBlur={(event) => {
          if (
            event.relatedTarget instanceof Node &&
            editorRef.current?.contains(event.relatedTarget) === true
          ) {
            return;
          }

          commitEdgeLabel(edgeId, draftLabel, label, onChangeLabel);
        }}
        onChange={(event) => {
          setDraftState({ ...currentDraftState, label: event.target.value });
        }}
        onCompositionEnd={(event) => {
          setDraftState({
            ...currentDraftState,
            isComposing: false,
            label: event.currentTarget.value,
          });
        }}
        onCompositionStart={() => {
          setDraftState({ ...currentDraftState, isComposing: true });
        }}
      />
      <EdgeDeleteButton edgeId={edgeId} onRemove={onRemove} />
    </fieldset>
  );
}

type EdgeLabelFieldProps = Pick<
  DOMAttributes<HTMLInputElement | HTMLTextAreaElement>,
  "onBlur" | "onCompositionEnd" | "onCompositionStart"
> & {
  readonly allowsLineBreaks: boolean;
  readonly isComposing: boolean;
  readonly value: string;
  readonly onChange: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
};

function EdgeLabelField({
  allowsLineBreaks,
  isComposing,
  value,
  ...handlers
}: EdgeLabelFieldProps) {
  const fieldProps = {
    ...handlers,
    "aria-label": t("接続ラベル"),
    className: "flow-edge-input nodrag nopan",
    placeholder: t("ラベル"),
    value,
    onClick: stopReactFlowEvent,
    onMouseDown: stopReactFlowEvent,
    onPointerDown: stopReactFlowEvent,
  };

  if (allowsLineBreaks) {
    return (
      <LabelTextarea
        {...fieldProps}
        lineCount={toLineCount(value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          commitOnEnter(event, isComposing);
        }}
      />
    );
  }

  return (
    <input
      {...fieldProps}
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === "Enter" && !isComposing) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function EdgeDeleteButton({
  edgeId,
  onRemove,
}: {
  readonly edgeId: string;
  readonly onRemove: (edgeId: string) => void;
}) {
  return (
    <button
      aria-label={t("接続を削除")}
      className="flow-edge-delete nodrag nopan"
      type="button"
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

function commitEdgeLabel(
  edgeId: string,
  draftLabel: string,
  label: string,
  onChangeLabel: (edgeId: string, label: string) => void,
) {
  if (draftLabel !== label) {
    onChangeLabel(edgeId, draftLabel);
  }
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
