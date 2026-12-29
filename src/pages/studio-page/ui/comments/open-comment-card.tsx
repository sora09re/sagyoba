import { t } from "../../../../shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import type { DiagramElements } from "../../model/workspace/diagram-elements";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { CommentCard } from "./comment-card";
import { CommentFormAt } from "./comment-form-at";
import { CommentList } from "./comment-list";
import { OpenThreadCard } from "./open-thread-card";
import { ReviewRequest } from "./review-request";
import { useCardProps } from "./use-card-props";
import type { CommentControls } from "./use-comment-view";

type OpenCommentCardProps = {
  readonly comments: Comments;
  readonly controls: CommentControls;
  readonly elements: DiagramElements;
  readonly onOpenThread: (id: Comments["threads"][number]["id"]) => void;
};

/** 開いている一覧・会話・書きかけのコメント。 */
export function OpenCommentCard({
  comments,
  controls,
  elements,
  onOpenThread,
}: OpenCommentCardProps) {
  const { close, view } = controls;
  const toCardProps = useCardProps(elements, view.kind);

  if (view.kind === "list") {
    return (
      <CommentCard {...toCardProps()} title={t("一覧")} onClose={close}>
        <CommentList
          canSend={comments.canSend}
          threads={comments.threads}
          toTitle={({ on }) => toCardProps(on).title}
          unreadableLines={comments.unreadableLines}
          onOpen={onOpenThread}
          onSetResolved={comments.setResolved}
        />
      </CommentCard>
    );
  }
  if (view.kind === "review") {
    return (
      comments.review !== undefined && (
        <CommentCard {...toCardProps()} title={t("まとめて頼む")} onClose={close}>
          <ReviewRequest
            comments={comments}
            review={comments.review}
            toTitle={({ on }) => toCardProps(on).title}
            onSent={(id) => {
              controls.openThread(id, true);
            }}
          />
        </CommentCard>
      )
    );
  }
  if (view.kind === "draft") {
    const { on } = view;
    return (
      <CommentCard {...toCardProps(on)} onClose={close}>
        {/* 後で送るときは、送るまで会話がないので、開いたまま、待っているコメントを見せる。 */}
        <CommentFormAt
          comments={comments}
          isFocusedWhenShown
          label={t("コメントを書く")}
          place={{ kind: "start", on }}
          suggestion={undefined}
          onAddedToReview={close}
          onSend={(text) => {
            controls.openThread(comments.start(on, text), isTouchScreen());
          }}
        />
      </CommentCard>
    );
  }
  return (
    view.kind === "thread" && (
      <OpenThreadCard
        comments={comments}
        controls={controls}
        toCardProps={toCardProps}
        view={view}
        onOpenThread={onOpenThread}
      />
    )
  );
}
