import { useState, type KeyboardEvent } from "react";
import type { CommentId } from "#shared/values.ts";
import type { SuggestedMessage } from "../model/suggested-message";

export type { SuggestedMessage };

type UseSuggestionInput = {
  readonly onTake: (text: string) => void;
  readonly suggestion: SuggestedMessage | undefined;
  readonly value: string;
};

/** 入力欄に出す候補と、その操作。 */
export type SuggestionControls = {
  /** もう出さない。 */
  readonly dismiss: () => void;
  /** 候補を入れるか、消すキーなら true。 */
  readonly handleKey: (event: KeyboardEvent) => boolean;
  /** 今出す候補。なければ undefined。 */
  readonly shown: string | undefined;
  readonly take: () => void;
};

/** 空の入力欄に薄く出す、次の一言の候補。Tab で入れ、Escape で消す。 */
export function useSuggestion({
  onTake,
  suggestion,
  value,
}: UseSuggestionInput): SuggestionControls {
  const [dismissedId, setDismissedId] = useState<CommentId>();
  const isShown = value === "" && suggestion?.id !== dismissedId;
  const shown = isShown ? suggestion?.text : undefined;
  const dismiss = () => {
    setDismissedId(suggestion?.id);
  };
  const take = () => {
    if (shown !== undefined) onTake(shown);
  };
  return {
    dismiss,
    handleKey: ({ key, shiftKey }) => {
      // Shift+Tab は、いつも前へ移る。
      if (shown === undefined || shiftKey) return false;
      if (key === "Tab") take();
      else if (key === "Escape") dismiss();
      else return false;
      return true;
    },
    shown,
    take,
  };
}
