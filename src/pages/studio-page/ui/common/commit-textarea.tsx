import { Textarea } from "@mantine/core";
import { useRef, type ComponentProps } from "react";
import { commitOnEnter } from "./inline-input-keyboard";
import { toLineCount } from "./line-count";
import {
  useCommitDraft,
  type CommitDraftFieldProp,
  type CommitDraftInput,
} from "./use-commit-draft";

type CommitTextareaProps = Omit<
  ComponentProps<typeof Textarea>,
  CommitDraftFieldProp | "classNames" | "onKeyDown" | "onKeyUp" | "rows"
> &
  CommitDraftInput;

export function CommitTextarea({ onCommit, syncKey, value, ...props }: CommitTextareaProps) {
  const { fieldProps, isComposing } = useCommitDraft({ onCommit, syncKey, value });
  const hasKeyDownSinceFocusRef = useRef(false);

  return (
    <Textarea
      {...props}
      {...fieldProps}
      classNames={{ input: "commit-textarea-input" }}
      rows={toLineCount(fieldProps.value)}
      onFocus={() => {
        hasKeyDownSinceFocusRef.current = false;
        fieldProps.onFocus();
      }}
      onKeyDown={(event) => {
        hasKeyDownSinceFocusRef.current = true;
        commitOnEnter(event, isComposing);
      }}
      onKeyUp={(event) => {
        if (event.key === "Tab" && !hasKeyDownSinceFocusRef.current) event.currentTarget.select();
      }}
    />
  );
}
