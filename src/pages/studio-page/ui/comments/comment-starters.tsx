import type { ReactNode } from "react";
import type { Comments } from "../../model/comments/comments";
import type { DiagramElements } from "../../model/diagram-elements";
import { DiffCommentStarters } from "./diff-comment-starters";
import {
  EditElementContext,
  CardPinsContext,
  CommentOnElementContext,
  StartCommentContext,
} from "../../../../shared/ui/comment-ports";
import { SendCommentContext } from "../html-document/html-comment-context";
import { createCardPins } from "./card-pins";
import type { CommentControls } from "./use-comment-view";

/** 図やノートの中の道具に、コメントを書き始める操作と、編集を開く操作と、カードの中に置く印を渡す。使えない所では渡さない。 */
export function CommentStarters({
  children,
  comments,
  controls,
  elements,
  hasEditor,
  hasPinsInCards,
}: {
  readonly children: ReactNode;
  readonly comments: Comments | undefined;
  readonly controls: CommentControls;
  readonly elements: DiagramElements;
  readonly hasEditor: boolean;
  /** スクロールに遅れず付いて動くよう、印を図の上に重ねず、カードの中に置くか。 */
  readonly hasPinsInCards: boolean;
}) {
  const { openThread, start, startEditing, startOn } = controls;
  const isEnabled = comments !== undefined;
  const send = (text: string) => {
    if (comments !== undefined) openThread(comments.start(undefined, text), true);
  };
  const renderCardPins = createCardPins({ comments, controls, elements, hasPinsInCards });
  return (
    <StartCommentContext value={isEnabled ? start : undefined}>
      <SendCommentContext value={comments?.canSend === true ? send : undefined}>
        <CommentOnElementContext value={isEnabled ? startOn : undefined}>
          <EditElementContext value={hasEditor ? startEditing : undefined}>
            <DiffCommentStarters comments={comments} controls={controls} files={elements.diffFiles}>
              <CardPinsContext value={renderCardPins}>{children}</CardPinsContext>
            </DiffCommentStarters>
          </EditElementContext>
        </CommentOnElementContext>
      </SendCommentContext>
    </StartCommentContext>
  );
}
