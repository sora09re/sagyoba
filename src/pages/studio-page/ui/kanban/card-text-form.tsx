import { Button, Textarea } from "@mantine/core";
import { useRef, useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { FileLinkList } from "../comments/file-link-list";
import { isPhone } from "../comments/is-phone";
import { useFileLinks } from "../comments/use-file-links";
import { isTypingKey } from "../../../../shared/lib/keyboard";

type CardTextFormProps = {
  readonly onClose: () => void;
  readonly onSubmit: (text: string) => void;
  readonly submitLabel: string;
  /** はじめに入れておく文。空なら、足すための欄として、続けて書けるように開いたままにする。 */
  readonly text: string;
};

/** カードの内容の入力欄。Enter か外を押すと決まり、Escape でやめる。1行目がカードの名前になる。 */
export function CardTextForm({ onClose, onSubmit, submitLabel, text }: CardTextFormProps) {
  const [draft, setDraft] = useState(text);
  const links = useFileLinks(setDraft);
  const isCancelledRef = useRef(false);
  const submit = () => {
    if (draft.trim() !== "" && draft !== text) onSubmit(draft);
  };
  const submitAndContinue = () => {
    const isAddingMore = text === "" && draft.trim() !== "";
    submit();
    if (isAddingMore) setDraft("");
    else {
      isCancelledRef.current = true;
      onClose();
    }
  };

  return (
    <div className="kanban-card-form">
      <FileLinkList links={links}>
        <Textarea
          ref={focusWhenShown}
          autosize
          aria-label={t("カードの内容")}
          maxRows={12}
          minRows={2}
          placeholder={t("1行目が名前、2行目からがメモ。@ でファイルへのリンク")}
          value={draft}
          onBlur={() => {
            links.close();
            if (isCancelledRef.current) return;
            submit();
            onClose();
          }}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            links.read(event.currentTarget);
          }}
          onKeyDown={(event) => {
            // 変換を確定する Enter や、やめる Escape では閉じない。
            if (isTypingKey(event.nativeEvent) || links.handleKey(event)) return;
            if (event.key === "Escape") {
              event.stopPropagation();
              isCancelledRef.current = true;
              onClose();
            }
            // スマホのキーボードには Shift+Enter がないので、Enter は改行にし、ボタンで決める。
            if (event.key !== "Enter" || event.shiftKey || isPhone()) return;
            event.preventDefault();
            submitAndContinue();
          }}
        />
      </FileLinkList>
      <Button
        size="compact-sm"
        onClick={submitAndContinue}
        onMouseDown={(event) => {
          // 欄からフォーカスを移さず、二重に決まらないようにする。
          event.preventDefault();
        }}
      >
        {submitLabel}
      </Button>
    </div>
  );
}

/** 書き足しやすいよう、文の終わりにカーソルを置く。 */
function focusWhenShown(input: HTMLTextAreaElement | null): void {
  input?.focus();
  input?.setSelectionRange(input.value.length, input.value.length);
}
