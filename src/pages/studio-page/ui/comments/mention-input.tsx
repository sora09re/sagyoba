import { Combobox, Textarea, useCombobox } from "@mantine/core";
import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { t } from "../../../../shared/lib/i18n";
import { isPhone } from "./is-phone";
import { MentionOptions } from "./mention-options";
import { SuggestionButton } from "./suggestion-button";
import { useMentionList } from "./use-mention-list";
import type { SuggestionControls } from "./use-suggestion";
import { isTypingKey } from "../../../../shared/lib/keyboard";

type MentionInputProps = {
  /** 今つながっている AI の名前。 */
  readonly aiNames: readonly string[];
  readonly description: string | undefined;
  /** 出したときに、入力欄へフォーカスを移すか。 */
  readonly isFocusedWhenShown: boolean;
  readonly label: string;
  readonly onChange: (text: string) => void;
  readonly onSend: () => void;
  readonly suggested: SuggestionControls;
  readonly value: string;
};

/** コメントの入力欄。@ を打つと、相手の AI か、リンクするファイルを選べる。候補があれば、Tab で入る。 */
export function MentionInput({
  aiNames,
  description,
  isFocusedWhenShown,
  label,
  onChange,
  onSend,
  suggested,
  value,
}: MentionInputProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const optionId = useId();
  const { activeIndex, choose, close, handleKey, candidates, read } = useMentionList({
    aiNames,
    onChange,
  });
  const isOpen = candidates.length > 0;
  const combobox = useCombobox({ opened: isOpen });

  useEffect(() => {
    // 出した直後は位置が決まっていないので、画面を動かさずにフォーカスする。
    if (isFocusedWhenShown) inputRef.current?.focus({ preventScroll: true });
  }, [isFocusedWhenShown]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // 変換を確定する Enter では、送りも選びもしない。
    if (isTypingKey(event.nativeEvent)) return;
    if (handleKey(event) || suggested.handleKey(event)) {
      event.preventDefault();
      // Escape で吹き出しまで閉じないようにする。
      event.stopPropagation();
      return;
    }
    // スマホのキーボードには Shift+Enter がないので、Enter は改行にし、ボタンで送る。
    if (event.key !== "Enter" || event.shiftKey || isPhone()) return;
    event.preventDefault();
    onSend();
  };

  return (
    <Combobox
      position="top-start"
      shadow="md"
      store={combobox}
      onOptionSubmit={(text) => {
        if (inputRef.current !== null) choose(inputRef.current, text);
      }}
    >
      <Combobox.Target withKeyboardNavigation={false}>
        <Textarea
          ref={inputRef}
          autosize
          aria-activedescendant={isOpen ? `${optionId}-${activeIndex}` : undefined}
          aria-label={label}
          className="comment-form-input"
          data-autofocus={isFocusedWhenShown}
          description={description}
          maxRows={8}
          placeholder={suggested.shown ?? label}
          rightSection={
            suggested.shown !== undefined && (
              <SuggestionButton inputRef={inputRef} suggested={suggested} />
            )
          }
          rightSectionWidth={44}
          size="sm"
          value={value}
          variant="unstyled"
          onBlur={close}
          onChange={({ currentTarget }) => {
            onChange(currentTarget.value);
            read(currentTarget);
          }}
          onKeyDown={handleKeyDown}
        />
      </Combobox.Target>
      <Combobox.Dropdown>
        <MentionOptions
          activeIndex={activeIndex}
          candidates={candidates}
          label={t("相手の AI とファイル")}
          optionId={optionId}
        />
      </Combobox.Dropdown>
    </Combobox>
  );
}
