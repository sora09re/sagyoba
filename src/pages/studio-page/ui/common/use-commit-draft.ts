import { useState } from "react";

type DraftState = {
  readonly isComposing: boolean;
  readonly isFocused: boolean;
  readonly syncKey: string;
  readonly value: string;
};

export type CommitDraftInput = {
  readonly syncKey: string;
  readonly value: string;
  readonly onCommit: (value: string) => void;
};

export type CommitDraftFieldProp =
  | "defaultValue"
  | "onBlur"
  | "onChange"
  | "onCompositionEnd"
  | "onCompositionStart"
  | "onFocus"
  | "value";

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

  const commitComposedText = (event: { readonly currentTarget: { readonly value: string } }) => {
    setDraftState({
      ...currentDraftState,
      isComposing: false,
      syncKey,
      value: event.currentTarget.value,
    });
    commitDraftValue(event.currentTarget.value);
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
      onCompositionEnd: commitComposedText,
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
