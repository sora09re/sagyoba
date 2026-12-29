import type { ReactNode } from "react";
import { findCommentedId } from "../../model/comments/comment-targets";
import type { Comments } from "../../model/comments/comments";
import type { DiagramElements } from "../../model/workspace/diagram-elements";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { CommentPins } from "./comment-pins";
import { ReviewDraftPin } from "./review-draft-pin";
import { toPins } from "./to-pins";
import type { CommentControls } from "./use-comment-view";

type CardPinsInput = {
  readonly comments: Comments | undefined;
  readonly controls: CommentControls;
  readonly elements: DiagramElements;
  readonly hasPinsInCards: boolean;
};

/** その ID のカードか行に付いた、コメントとレビューの下書きの印を描く関数を作る。付いていなければ、undefined を返す。 */
export function createCardPins({
  comments,
  controls: { openThread, startOnLines, view },
  elements,
  hasPinsInCards,
}: CardPinsInput): (id: string) => ReactNode {
  const cardPins = hasPinsInCards ? toPins(elements, comments?.threads) : [];
  const draftPins = (comments?.review?.drafts ?? []).map((draft) => ({
    anchorId: findCommentedId(elements, draft.on),
    draft,
  }));
  return (id) => {
    const pins = cardPins.filter(({ anchorId }) => anchorId === id);
    const drafts = draftPins.filter(({ anchorId }) => anchorId === id);
    return pins.length + drafts.length === 0 ? undefined : (
      <>
        <CommentPins
          isInCard
          elements={elements}
          openId={view.kind === "thread" ? view.id : undefined}
          pins={pins}
          onOpen={(threadId) => {
            openThread(threadId, isTouchScreen());
          }}
        />
        {drafts.map(({ draft }) => (
          <ReviewDraftPin key={draft.id} draft={draft} onOpen={startOnLines} />
        ))}
      </>
    );
  };
}
