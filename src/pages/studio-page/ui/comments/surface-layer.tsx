import type { RefObject } from "react";
import type { Comments } from "../../model/comments/comments";
import type { DiagramElements } from "../../model/workspace/diagram-elements";
import { CommentLayer } from "./comment-layer";
import type { ElementEditor } from "./element-editor-card";
import { ElementLayer } from "./element-layer";
import { toPins } from "./to-pins";
import type { CommentControls } from "./use-comment-view";
import { useFollowElements } from "./use-follow-elements";

type SurfaceLayerProps = {
  /** コメントを使えない所では undefined。 */
  readonly comments: Comments | undefined;
  readonly controls: CommentControls;
  readonly editor: ElementEditor | undefined;
  readonly elements: DiagramElements;
  /** 印をカードの中に置き、上に重ねないか。 */
  readonly hasPinsInCards: boolean;
  readonly surfaceRef: RefObject<HTMLElement | null>;
};

/** 図に重ねる、コメントと、選んだ要素の編集。 */
export function SurfaceLayer({
  comments,
  controls,
  editor,
  elements,
  hasPinsInCards,
  surfaceRef,
}: SurfaceLayerProps) {
  const pins = hasPinsInCards ? [] : toPins(elements, comments?.threads);
  const anchorId = editor?.id ?? controls.pressedId;
  useFollowElements(
    surfaceRef,
    pins.length > 0 || controls.view.kind !== "closed" || anchorId !== undefined,
  );

  return (
    <div className="comment-layer">
      {comments !== undefined && (
        <CommentLayer
          comments={comments}
          controls={controls}
          elements={elements}
          pins={pins}
          surfaceRef={surfaceRef}
        />
      )}
      <ElementLayer
        anchorId={anchorId}
        controls={controls}
        editor={editor}
        hasComments={comments !== undefined}
      />
    </div>
  );
}
