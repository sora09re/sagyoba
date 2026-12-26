import { TextInput } from "@mantine/core";
import type { ComponentProps } from "react";
import {
  useCommitDraft,
  type CommitDraftFieldProp,
  type CommitDraftInput,
} from "./use-commit-draft";

type CommitTextInputProps = Omit<
  ComponentProps<typeof TextInput>,
  CommitDraftFieldProp | "onKeyDown"
> &
  CommitDraftInput;

export function CommitTextInput({ onCommit, syncKey, value, ...props }: CommitTextInputProps) {
  const { commit, onChange, save, text } = useCommitDraft({ onCommit, syncKey, value });

  return (
    <TextInput
      {...props}
      value={text}
      onBlur={commit}
      onChange={onChange}
      onCompositionEnd={(event) => {
        save(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}
