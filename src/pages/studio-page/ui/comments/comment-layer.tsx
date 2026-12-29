import type { RefObject } from "react";
import type { Comments } from "../../model/comments/comments";
import type { DiagramElements } from "../../model/workspace/diagram-elements";
import { CommentPins } from "./comment-pins";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { showQuote } from "../quotes/quotes";
import { OpenCommentCard } from "./open-comment-card";
import { CommentPrompts } from "./comment-prompts";
import type { toPins } from "./to-pins";
import type { CommentControls } from "./use-comment-view";
import { useMarkSeen } from "./use-mark-seen";

type CommentLayerProps = {
  readonly comments: Comments;
  readonly controls: CommentControls;
  readonly elements: DiagramElements;
  readonly pins: ReturnType<typeof toPins>;
  readonly surfaceRef: RefObject<HTMLElement | null>;
};

/** 図に重ねる、コメントの道具・印・吹き出し。 */
export function CommentLayer({
  comments,
  controls,
  elements,
  pins,
  surfaceRef,
}: CommentLayerProps) {
  const { view } = controls;
  const hoveredId = view.kind === "picking" ? view.hoveredId : undefined;
  const openThreadId = view.kind === "thread" ? view.id : undefined;
  const isCardOpen = ["draft", "list", "review", "thread"].includes(view.kind);
  const openThread = (id: Comments["threads"][number]["id"]) => {
    // 指で使う画面では、返信の欄にもフォーカスを移さない。書くときに、欄を押してもらう。
    controls.openThread(id, isTouchScreen());
    const on = comments.threads.find((thread) => thread.id === id)?.on;
    if (typeof on === "object" && "quote" in on) showQuote(surfaceRef.current, on);
  };
  useMarkSeen(
    comments,
    comments.threads.filter(({ id }) => id === openThreadId),
  );

  return (
    <>
      {hoveredId !== undefined && (
        <div className="comment-outline" data-anchor={hoveredId} data-follow="outline" />
      )}
      <CommentPins elements={elements} openId={openThreadId} pins={pins} onOpen={openThread} />
      <CommentPrompts
        comments={comments}
        controls={controls}
        surfaceRef={surfaceRef}
        onOpenThread={openThread}
      />
      {isCardOpen && (
        <OpenCommentCard
          comments={comments}
          controls={controls}
          elements={elements}
          onOpenThread={openThread}
        />
      )}
    </>
  );
}
