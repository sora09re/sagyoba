import { t } from "../../../../shared/lib/i18n";
import { useEffect, useRef } from "react";
import { handleInlineInputKeyDown } from "../../../../shared/lib/keyboard";

/** 状態や複合状態の名前を、その場で書き換える入力欄。Enter で決定、Escape で取り消す。 */
export function StateLabelEditor({
  className,
  label,
  onCommit,
}: {
  readonly className: string;
  readonly label: string;
  readonly onCommit: (label: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <input
      ref={inputRef}
      aria-label={t("状態名")}
      className={`${className} nodrag nopan`}
      defaultValue={label}
      size={Math.max(8, label.length + 2)}
      onBlur={(event) => {
        onCommit(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        handleInlineInputKeyDown(event);
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    />
  );
}
