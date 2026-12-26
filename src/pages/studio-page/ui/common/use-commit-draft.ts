import { useState } from "react";

type DraftState = {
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
  | "onFocus"
  | "value";

export function useCommitDraft({ onCommit, syncKey, value }: CommitDraftInput) {
  const [draftState, setDraftState] = useState<DraftState>({
    isFocused: false,
    syncKey,
    value,
  });
  const currentDraftState =
    draftState.syncKey === syncKey ? draftState : { isFocused: false, syncKey, value };
  const draftValue = currentDraftState.isFocused ? currentDraftState.value : value;

  const commitDraftValue = (nextValue: string) => {
    if (nextValue !== value) {
      onCommit(nextValue);
    }
  };

  return {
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
      commitDraftValue(event.currentTarget.value);
    },
    onFocus: () => {
      setDraftState({ isFocused: true, syncKey, value });
    },
  };
}
