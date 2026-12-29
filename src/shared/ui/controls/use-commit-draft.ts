import { useState } from "react";

type Draft = { readonly syncKey: string; readonly text: string };

export type CommitDraftInput = {
  readonly syncKey: string;
  readonly value: string;
  readonly onCommit: (value: string) => void;
};

export type CommitDraftFieldProp = "defaultValue" | "onBlur" | "onChange" | "value";

type TextEvent = { readonly currentTarget: { readonly value: string } };

export function useCommitDraft({ onCommit, syncKey, value }: CommitDraftInput) {
  const [draft, setDraft] = useState<Draft>();
  const text = draft?.syncKey === syncKey ? draft.text : value;

  return {
    commit: () => {
      setDraft(undefined);
      if (text !== value) onCommit(text);
    },
    onChange: (event: TextEvent) => {
      setDraft({ syncKey, text: event.currentTarget.value });
    },
    text,
  };
}
