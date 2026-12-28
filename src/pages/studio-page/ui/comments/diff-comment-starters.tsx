import type { ReactNode } from "react";
import type { DiffFile } from "#shared/diff-text.ts";
import type { Comments } from "../../model/comments/comments";
import { toDiffMarks } from "../../model/comments/diff-line-places";
import { CommentOnLinesContext, DiffMarksContext } from "../diff-document/diff-comment-context";
import type { CommentControls } from "./use-comment-view";

/** 差分の行に、コメントを書き始める操作と、コメントの付いた行を渡す。 */
export function DiffCommentStarters({
  children,
  comments,
  controls: { startOnLines, view },
  files,
}: {
  readonly children: ReactNode;
  readonly comments: Comments | undefined;
  readonly controls: CommentControls;
  /** 差分でなければ undefined。 */
  readonly files: readonly DiffFile[] | undefined;
}) {
  return (
    <CommentOnLinesContext value={comments === undefined ? undefined : startOnLines}>
      <DiffMarksContext
        value={toDiffMarks(files, comments?.threads ?? [], view, comments?.review?.drafts)}
      >
        {children}
      </DiffMarksContext>
    </CommentOnLinesContext>
  );
}
