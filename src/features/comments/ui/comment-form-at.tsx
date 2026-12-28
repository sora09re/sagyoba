import type { DelayedPlace } from "#shared/delayed-comments.ts";
import type { Comments } from "../model/comments";
import { isSamePlace } from "../model/delayed-place";
import type { SuggestedMessage } from "../model/suggested-message";
import { CommentForm } from "./comment-form";
import { DelayedComments } from "./delayed-comments";
import { ReviewDrafts } from "./review-drafts";

type CommentFormAtProps = {
  readonly comments: Comments;
  readonly isFocusedWhenShown: boolean;
  readonly label: string;
  /** レビューの下書きに足した後。 */
  readonly onAddedToReview?: () => void;
  readonly onSend: (text: string) => void;
  readonly place: DelayedPlace;
  readonly suggestion: SuggestedMessage | undefined;
};

/** 1つの場所にコメントを書く欄。その場所に後で送るものがあれば、上に並べる。 */
export function CommentFormAt({
  comments,
  isFocusedWhenShown,
  label,
  onAddedToReview,
  onSend,
  place,
  suggestion,
}: CommentFormAtProps) {
  const { review } = comments;
  // ためるのは、差分の行に付ける新しいコメントだけ。
  const lines =
    place.kind === "start" && typeof place.on === "object" && "path" in place.on
      ? place.on
      : undefined;
  return (
    <>
      {review !== undefined && lines !== undefined && (
        <ReviewDrafts
          canSend={comments.canSend}
          drafts={review.drafts.filter(({ on }) => isSamePlace({ kind: "start", on }, place))}
          review={review}
        />
      )}
      <DelayedComments
        comments={comments.delayed.filter((comment) => isSamePlace(comment.place, place))}
        onChange={comments.changeDelayed}
      />
      <CommentForm
        aiNames={comments.aiNames}
        canSend={comments.canSend}
        isFocusedWhenShown={isFocusedWhenShown}
        label={label}
        suggestion={suggestion}
        onAddToReview={
          review === undefined || lines === undefined
            ? undefined
            : (text) => {
                review.add(lines, text);
                onAddedToReview?.();
              }
        }
        onSend={onSend}
        onSendLater={(text, sendAt) => {
          comments.sendLater(place, text, sendAt);
        }}
      />
    </>
  );
}
