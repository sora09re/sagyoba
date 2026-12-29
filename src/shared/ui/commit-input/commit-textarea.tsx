import { Textarea } from "@mantine/core";
import { useRef, type ComponentProps } from "react";
import { commitOnEnter } from "../../lib/keyboard";
import {
  useCommitDraft,
  type CommitDraftFieldProp,
  type CommitDraftInput,
} from "../../lib/commit-draft";

type CommitTextareaProps = Omit<
  ComponentProps<typeof Textarea>,
  CommitDraftFieldProp | "classNames" | "onFocus" | "onKeyDown" | "onKeyUp" | "rows"
> &
  CommitDraftInput;

export function CommitTextarea({ onCommit, syncKey, value, ...props }: CommitTextareaProps) {
  const { commit, onChange, text } = useCommitDraft({ onCommit, syncKey, value });
  const hasKeyDownSinceFocusRef = useRef(false);

  return (
    <Textarea
      {...props}
      classNames={{ input: "commit-textarea-input" }}
      rows={text.split("\n").length}
      value={text}
      onBlur={commit}
      onChange={onChange}
      onFocus={() => {
        hasKeyDownSinceFocusRef.current = false;
      }}
      onKeyDown={(event) => {
        hasKeyDownSinceFocusRef.current = true;
        commitOnEnter(event);
      }}
      onKeyUp={(event) => {
        if (event.key === "Tab" && !hasKeyDownSinceFocusRef.current) event.currentTarget.select();
      }}
    />
  );
}
