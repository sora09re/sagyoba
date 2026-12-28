import type { CommentControls } from "./use-comment-view";
import { ElementEditorCard, type ElementEditor } from "./element-editor-card";
import { ElementPrompt } from "./element-prompt";

type ElementLayerProps = {
  /** 選んでいる要素か、最後に押した要素。 */
  readonly anchorId: string | undefined;
  readonly controls: CommentControls;
  readonly editor: ElementEditor | undefined;
  readonly hasComments: boolean;
};

/** 選んだ要素のそばに出すもの。初めはボタンだけを出し、「編集」を押すと吹き出しを開く。 */
export function ElementLayer({ anchorId, controls, editor, hasComments }: ElementLayerProps) {
  const { close, startEditing, startOn, view } = controls;
  const isIdle = view.kind === "closed" || view.kind === "list";
  if (view.kind === "edit") {
    return editor !== undefined && <ElementEditorCard editor={editor} onClose={close} />;
  }
  return (
    anchorId !== undefined &&
    isIdle && (
      <ElementPrompt
        anchorId={anchorId}
        onComment={
          hasComments
            ? () => {
                startOn(anchorId);
              }
            : undefined
        }
        onEdit={editor && startEditing}
      />
    )
  );
}
