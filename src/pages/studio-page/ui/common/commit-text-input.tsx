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

/** 1行の欄。Enter か、欄を離れたときに決定する。 */
export function CommitTextInput({ onCommit, syncKey, value, ...props }: CommitTextInputProps) {
  const { fieldProps, isComposing } = useCommitDraft({ onCommit, syncKey, value });

  return (
    <TextInput
      {...props}
      {...fieldProps}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !isComposing) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}
