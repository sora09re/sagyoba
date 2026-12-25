import { useState } from "react";

type DraftState = {
  readonly isComposing: boolean;
  readonly isFocused: boolean;
  readonly syncKey: string;
  readonly value: string;
};

export type CommitDraftInput = {
  /** 編集する相手の ID。変わったら、書きかけの文字を捨てる。 */
  readonly syncKey: string;
  readonly value: string;
  readonly onCommit: (value: string) => void;
};

/** 欄の props のうち、書きかけの文字を扱うために useCommitDraft が決めるもの。 */
export type CommitDraftFieldProp =
  | "defaultValue"
  | "onBlur"
  | "onChange"
  | "onCompositionEnd"
  | "onCompositionStart"
  | "onFocus"
  | "value";

/** 書きかけの文字を欄の中に持ち、欄を離れたとき（変換の確定でも）に、変わっていれば渡す。 */
export function useCommitDraft({ onCommit, syncKey, value }: CommitDraftInput) {
  const [draftState, setDraftState] = useState<DraftState>({
    isComposing: false,
    isFocused: false,
    syncKey,
    value,
  });
  const currentDraftState =
    draftState.syncKey === syncKey
      ? draftState
      : { isComposing: false, isFocused: false, syncKey, value };
  const draftValue = currentDraftState.isFocused ? currentDraftState.value : value;

  const commitDraftValue = (nextValue: string) => {
    if (nextValue !== value) {
      onCommit(nextValue);
    }
  };

  return {
    fieldProps: {
      value: draftValue,
      onBlur: () => {
        setDraftState({ ...currentDraftState, isFocused: false });
        commitDraftValue(draftValue);
      },
      onChange: (event: { readonly target: { readonly value: string } }) => {
        setDraftState({
          ...currentDraftState,
          syncKey,
          value: event.target.value,
        });
      },
      onCompositionEnd: (event: { readonly currentTarget: { readonly value: string } }) => {
        setDraftState({
          ...currentDraftState,
          isComposing: false,
          syncKey,
          value: event.currentTarget.value,
        });
        commitDraftValue(event.currentTarget.value);
      },
      onCompositionStart: () => {
        setDraftState({ ...currentDraftState, isComposing: true });
      },
      onFocus: () => {
        setDraftState({
          isComposing: false,
          isFocused: true,
          syncKey,
          value,
        });
      },
    },
    isComposing: currentDraftState.isComposing,
  };
}
