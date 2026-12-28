import type { RefObject } from "react";
import { t } from "@/shared/lib/i18n";
import type { SuggestionControls } from "./use-suggestion";

type SuggestionButtonProps = {
  readonly inputRef: RefObject<HTMLTextAreaElement | null>;
  readonly suggested: SuggestionControls;
};

/** 候補を入れるボタン。Tab で入ることを示し、Tab のないスマホでは押して入れる。 */
export function SuggestionButton({ inputRef, suggested }: SuggestionButtonProps) {
  return (
    <button
      aria-label={t("候補「{0}」を入れる", suggested.shown ?? "")}
      className="comment-suggestion-button"
      type="button"
      onClick={() => {
        suggested.take();
        inputRef.current?.focus();
      }}
    >
      Tab
    </button>
  );
}
