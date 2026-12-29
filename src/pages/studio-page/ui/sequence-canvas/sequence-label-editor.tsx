import { useRef, useState } from "react";
import { toShrunk } from "./sequence-shrink";
import { measureSequenceText, type SequenceTextKind } from "./sequence-text-measure";
import { isTypingKey } from "../../../../shared/ui/controls";

/**
 * キャンバスの上で文字を直す入力欄。開いたときに文字を全部選び、打った長さに合わせて広がる。
 * Enter かフォーカスを外すと確定し、Escape で取り消す。変換中の Enter では確定しない。
 */
export function SequenceLabelEditor({
  align,
  ariaLabel,
  kind,
  left,
  minWidth,
  top,
  value,
  onCancel,
  onCommit,
}: {
  readonly align: "center" | "start";
  readonly ariaLabel: string;
  readonly kind: SequenceTextKind;
  readonly left: number;
  readonly minWidth: number;
  readonly top: number;
  readonly value: string;
  readonly onCancel: () => void;
  readonly onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const isFocusedRef = useRef(false);
  const isCancelledRef = useRef(false);
  const width = Math.max(minWidth, measureSequenceText(draft, kind) + 32);

  return (
    <input
      aria-label={ariaLabel}
      className={`sequence-inline-control sequence-label-editor sequence-label-editor-${kind}`}
      ref={(element) => {
        if (element !== null && !isFocusedRef.current) {
          isFocusedRef.current = true;
          element.focus();
          element.select();
        }
      }}
      style={{
        left: toShrunk(left, align === "center" ? -width / 2 : 0),
        top: toShrunk(top),
        width,
      }}
      value={draft}
      onBlur={() => {
        if (isCancelledRef.current) {
          return;
        }

        if (draft !== value) {
          onCommit(draft);
        }

        onCancel();
      }}
      onChange={(event) => {
        setDraft(event.currentTarget.value);
      }}
      onClick={(event) => {
        event.stopPropagation();
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
      }}
      onKeyDown={(event) => {
        if (isTypingKey(event.nativeEvent)) {
          return;
        }

        if (event.key === "Enter") {
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          isCancelledRef.current = true;
          onCancel();
        }
      }}
    />
  );
}
