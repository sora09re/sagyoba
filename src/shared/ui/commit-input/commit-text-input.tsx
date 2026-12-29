import { TextInput } from "@mantine/core";
import type { ComponentProps } from "react";
import {
  useCommitDraft,
  type CommitDraftFieldProp,
  type CommitDraftInput,
} from "../../lib/commit-draft";
import { isTypingKey } from "../../lib/keyboard";

type CommitTextInputProps = Omit<
  ComponentProps<typeof TextInput>,
  CommitDraftFieldProp | "onKeyDown"
> &
  CommitDraftInput;

export function CommitTextInput({ onCommit, syncKey, value, ...props }: CommitTextInputProps) {
  const { commit, onChange, text } = useCommitDraft({ onCommit, syncKey, value });

  return (
    <TextInput
      {...props}
      value={text}
      onBlur={commit}
      onChange={onChange}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !isTypingKey(event.nativeEvent)) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}
