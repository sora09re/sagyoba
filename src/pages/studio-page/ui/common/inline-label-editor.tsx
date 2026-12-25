import { useEffect, useRef, useState } from "react";
import { handleInlineTextareaKeyDown } from "./inline-input-keyboard";
import { LabelTextarea } from "./label-textarea";
import { toLineCount } from "./line-count";

/**
 * グループや状態の名前を、その場で書き換える欄。開いたときに文字を全部選ぶ。
 * Enter で決定、Shift+Enter で改行、Escape で取り消す。
 */
export function InlineLabelEditor({
  ariaLabel,
  className,
  label,
  onCommit,
}: {
  readonly ariaLabel: string;
  readonly className: string;
  readonly label: string;
  readonly onCommit: (label: string) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [lineCount, setLineCount] = useState(() => toLineCount(label));

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  return (
    <LabelTextarea
      ref={textareaRef}
      aria-label={ariaLabel}
      className={`${className} nodrag nopan`}
      defaultValue={label}
      lineCount={lineCount}
      size={Math.max(8, ...label.split("\n").map((line) => line.length + 2))}
      onBlur={(event) => {
        onCommit(event.currentTarget.value);
      }}
      onChange={(event) => {
        setLineCount(toLineCount(event.currentTarget.value));
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        handleInlineTextareaKeyDown(event);
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    />
  );
}
