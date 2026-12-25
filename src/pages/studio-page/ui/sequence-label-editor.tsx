import { useRef, useState } from "react";
import { commitOnEnter } from "./common/inline-input-keyboard";
import { LabelTextarea } from "./common/label-textarea";
import { toLineCount } from "./common/line-count";
import type { EditorPlacement } from "./sequence-inline-placement";
import { toShrunk } from "./sequence-shrink";
import { measureSequenceText } from "./sequence-text-measure";

/** 欄の1行の高さ。 */
const lineHeight = 19;
/** 増えた行のうち、上へ伸ばす割合。 */
const upwardRatio = { both: 0.5, down: 0, up: 1 } as const satisfies Record<
  EditorPlacement["grow"],
  number
>;

/**
 * キャンバスの上で文字を直す入力欄。開いたときに文字を全部選び、打った長さに合わせて広がる。
 * Enter かフォーカスを外すと確定し、Shift+Enter で改行し、Escape で取り消す。変換中の Enter では確定しない。
 */
export function SequenceLabelEditor({
  align,
  ariaLabel,
  grow,
  kind,
  left,
  minWidth,
  top,
  value,
  onCancel,
  onCommit,
}: EditorPlacement & {
  readonly value: string;
  readonly onCancel: () => void;
  readonly onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const isFocusedRef = useRef(false);
  const isCancelledRef = useRef(false);
  const lineCount = toLineCount(draft);
  const width = Math.max(minWidth, measureSequenceText(draft, kind) + 32);

  return (
    <LabelTextarea
      aria-label={ariaLabel}
      className={`sequence-inline-control sequence-label-editor sequence-label-editor-${kind}`}
      lineCount={lineCount}
      ref={(element) => {
        if (element !== null && !isFocusedRef.current) {
          isFocusedRef.current = true;
          element.focus();
          element.select();
        }
      }}
      style={{
        left: toShrunk(left, align === "center" ? -width / 2 : 0),
        lineHeight: `${lineHeight}px`,
        // 上へ伸ばしても、図の上の端は越えない。
        top: `max(0px, ${toShrunk(top, -(lineCount - 1) * lineHeight * upwardRatio[grow])})`,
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
        commitOnEnter(event);

        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          isCancelledRef.current = true;
          onCancel();
        }
      }}
    />
  );
}
