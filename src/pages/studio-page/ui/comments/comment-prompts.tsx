import type { CommentId } from "#shared/values.ts";
import type { RefObject } from "react";
import type { Comments } from "../../model/comments/comments";
import { useShownSelection } from "../quotes/use-shown-selection";
import { PaneTools } from "../../../../shared/ui/controls";
import { CommentTools } from "./comment-tools";
import { SelectionCommentButton } from "./selection-comment-button";
import { UnreadNotice } from "./unread-notice";
import type { CommentControls } from "./use-comment-view";
import { useRequestedQuote } from "./use-requested-quote";

type CommentPromptsProps = {
  readonly comments: Comments;
  readonly controls: CommentControls;
  readonly onOpenThread: (id: CommentId) => void;
  readonly surfaceRef: RefObject<HTMLElement | null>;
};

/** 話し始めるための道具。コメントのボタンと一覧、AI から届いた知らせと、選んだ文のそばのボタン。 */
export function CommentPrompts({
  comments,
  controls,
  onOpenThread,
  surfaceRef,
}: CommentPromptsProps) {
  const { start, view } = controls;
  useRequestedQuote(view, comments.threads, surfaceRef);
  const selection = useShownSelection(surfaceRef, view.kind !== "draft");
  const opened = comments.threads.find(({ id }) => view.kind === "thread" && id === view.id)?.on;
  // 会話を開くと、その文が選ばれる。同じ文には、ボタンを出さない。
  const isOpened = selection !== undefined && selection.isCommentedBy(opened);

  return (
    <>
      <PaneTools>
        <CommentTools
          controls={controls}
          draftCount={comments.review?.drafts.length ?? 0}
          threads={comments.threads}
        />
      </PaneTools>
      {view.kind === "closed" && (
        <UnreadNotice
          threads={comments.unreadThreads}
          onDismiss={() => {
            comments.markSeen(comments.unreadThreads);
          }}
          onOpen={onOpenThread}
        />
      )}
      {selection !== undefined && !isOpened && (
        <SelectionCommentButton selection={selection} surfaceRef={surfaceRef} onStart={start} />
      )}
    </>
  );
}
