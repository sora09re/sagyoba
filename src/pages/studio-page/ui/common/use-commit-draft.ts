import { useState } from "react";

type Draft = { readonly syncKey: string; readonly text: string };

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
  | "value";

type TextEvent = { readonly currentTarget: { readonly value: string } };

export function useCommitDraft({ onCommit, syncKey, value }: CommitDraftInput) {
  const [draft, setDraft] = useState<Draft>();
  const text = draft?.syncKey === syncKey ? draft.text : value;

  const save = (nextText: string) => {
    if (nextText !== value) {
      onCommit(nextText);
    }
  };

  return {
    commit: () => {
      setDraft(undefined);
      save(text);
    },
    onChange: (event: TextEvent) => {
      setDraft({ syncKey, text: event.currentTarget.value });
    },
    save,
    text,
  };
}
