import { TextInput } from "@mantine/core";
import { useRef, useState } from "react";
import { t } from "../../lib/i18n";
import { isTypingKey } from "../../lib/keyboard";

/** 名前の入力欄。Enter か外を押すと決まり、Escape でやめる。 */
export function TitleInput({
  label = t("名前"),
  onClose,
  onRename,
  title,
}: {
  readonly label?: string;
  readonly onClose: () => void;
  readonly onRename: (title: string) => void;
  readonly title: string;
}) {
  const [text, setText] = useState(title);
  const isCancelledRef = useRef(false);

  return (
    <TextInput
      ref={selectWhenShown}
      aria-label={label}
      size="xs"
      value={text}
      onBlur={() => {
        const next = text.trim();
        if (!isCancelledRef.current && next !== "" && next !== title) onRename(next);
        onClose();
      }}
      onChange={(event) => {
        setText(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        // 変換を確定する Enter や、やめる Escape では閉じない。
        if (isTypingKey(event.nativeEvent)) return;
        if (event.key === "Escape") isCancelledRef.current = true;
        if (event.key === "Enter" || event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function selectWhenShown(input: HTMLInputElement | null): void {
  input?.select();
}
