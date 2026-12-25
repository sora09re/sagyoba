import { Textarea } from "@mantine/core";
import type { ComponentProps } from "react";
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

/** 図の名前のように、改行できる欄。Enter か、欄を離れたときに決定し、Shift+Enter で改行する。 */
export function CommitTextarea({ onCommit, syncKey, value, ...props }: CommitTextareaProps) {
  const { fieldProps, isComposing } = useCommitDraft({ onCommit, syncKey, value });

  return (
    <Textarea
      {...props}
      {...fieldProps}
      classNames={{ input: "commit-textarea-input" }}
      rows={toLineCount(fieldProps.value)}
      onKeyDown={(event) => {
        commitOnEnter(event, isComposing);
      }}
      onKeyUp={(event) => {
        // Tab で欄に入ったら、1行の欄と同じく、文字を全部選ぶ。
        if (event.key === "Tab") event.currentTarget.select();
      }}
    />
  );
}
