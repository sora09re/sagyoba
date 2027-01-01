import type { CommentId } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import type { CommentView } from "../../model/comments/comment-view";
import type { Comments } from "../../model/comments/comments";
import { CommentCard } from "./comment-card";
import { CommentThreadView, DeletedComment } from "./comment-thread";
import { ResolvedBanner, ThreadActions } from "./thread-actions";
import { ReviewProgress } from "./review-progress";
import type { useCardProps } from "./use-card-props";
import { useResolutionFocus } from "./use-resolution-focus";
import type { CommentControls } from "./use-comment-view";

type OpenThreadCardProps = {
  readonly comments: Comments;
  readonly controls: Pick<CommentControls, "close">;
  readonly onOpenThread: (id: CommentId) => void;
  readonly toCardProps: ReturnType<typeof useCardProps>;
  readonly view: Extract<CommentView, { readonly kind: "thread" }>;
};

/** 開いている会話。消したばかりなら、元に戻せるようにする。 */
export function OpenThreadCard({
  comments,
  controls: { close },
  onOpenThread,
  toCardProps,
  view,
}: OpenThreadCardProps) {
  const focus = useResolutionFocus();
  const thread = comments.threads.find(({ id }) => id === view.id);
  const deletedThread = comments.deletedThreads.find(({ id }) => id === view.id);
  if (deletedThread !== undefined) {
    return (
      <CommentCard {...toCardProps(deletedThread.on)} onClose={close}>
        <DeletedComment
          canSend={comments.canSend}
          label={t("会話を削除しました。")}
          onRestore={() => {
            comments.setDeleted(deletedThread.id, false);
          }}
        />
      </CommentCard>
    );
  }
  return (
    thread !== undefined && (
      <CommentCard
        {...toCardProps(thread.on)}
        key={thread.id}
        actions={<ThreadActions comments={comments} focus={focus} thread={thread} />}
        banner={<ResolvedBanner comments={comments} focus={focus} thread={thread} />}
        onClose={close}
      >
        <ReviewProgress
          threads={comments.threads.filter(({ id }) => thread.review?.includes(id) === true)}
          toTitle={({ on }) => toCardProps(on).title}
          onOpen={onOpenThread}
        />
        <CommentThreadView
          comments={comments}
          isFocusedWhenShown={!view.isFocusKept}
          thread={thread}
        />
      </CommentCard>
    )
  );
}
