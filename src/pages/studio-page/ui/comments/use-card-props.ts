import { useState } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import { findCommentedId, toTargetTitle } from "../../model/comments/comment-targets";
import type { CommentView } from "../../model/comments/comment-view";
import type { DiagramElements } from "../../model/workspace/diagram-elements";
import type { PlaceInSurface } from "./use-follow-elements";

export type CardLayout = {
  readonly chosenHeight: number | undefined;
  readonly place: PlaceInSurface;
};

type ArrangedCard = { readonly anchorId: string | undefined; readonly layout: CardLayout };

/** 前の吹き出しの続きとして出す画面。ほかの画面に切り替えたら、動かした位置と変えた高さを忘れる。 */
const continuedKinds: Partial<Record<CommentView["kind"], readonly CommentView["kind"][]>> = {
  draft: ["thread"],
  review: ["thread"],
  thread: ["draft"],
};

export function useCardProps(elements: DiagramElements, kind: CommentView["kind"]) {
  const [arranged, setArranged] = useState<ArrangedCard>();
  const [shownKind, setShownKind] = useState(kind);
  if (kind !== shownKind) {
    setShownKind(kind);
    if (continuedKinds[shownKind]?.includes(kind) !== true) setArranged(undefined);
  }
  return (on?: CommentTarget) => {
    const anchorId = findCommentedId(elements, on);
    return {
      anchorId,
      layout: canKeepLayout(arranged, anchorId) ? arranged?.layout : undefined,
      onArrange: (layout: CardLayout) => {
        setArranged({ anchorId, layout });
      },
      title: toTargetTitle(elements, on),
    };
  };
}

function canKeepLayout(arranged: ArrangedCard | undefined, anchorId: string | undefined): boolean {
  const hasNoElement = anchorId === undefined;
  const isSameElement = anchorId === arranged?.anchorId;
  return hasNoElement || isSameElement;
}
