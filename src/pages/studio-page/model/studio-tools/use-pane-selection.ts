import { useState } from "react";
import type { CommentId } from "#shared/values.ts";
import type { SelectedElement } from "../../../../entities/flowchart";
import { closedCommentView, type CommentView } from "../comments/comment-view";
import type { ElementSelection } from "./element-selection";
import type { SequenceSelection } from "../../../../entities/sequence";

const noNodeIds: readonly string[] = [];

/** 左右の画面の1つで選んでいるものと、開いているコメント。別の図に替わったら、前の図のものは残さない。 */
export function usePaneSelection(diagramId: string | undefined) {
  const [shownId, setShownId] = useState(diagramId);
  const [selectedElement, setSelectedElement] = useState<SelectedElement>();
  const [elementSelection, setElementSelection] = useState<ElementSelection>();
  const [sequenceSelection, setSequenceSelection] = useState<SequenceSelection>();
  const [selectedGroupId, setSelectedGroupId] = useState<string>();
  const [selectedNodeIds, setSelectedNodeIds] = useState(noNodeIds);
  /** 元のファイルの中身を見ている図。別の図に替わったら、ふつうの表示に戻す。 */
  const [sourceId, setSourceId] = useState<string>();
  /** どの図のものかも持ち、これから開く図の会話も、先に決めておけるようにする。 */
  const [comment, setComment] = useState({ diagramId, view: closedCommentView });
  if (shownId !== diagramId) {
    setShownId(diagramId);
    setSelectedElement(undefined);
    setElementSelection(undefined);
    setSequenceSelection(undefined);
    setSelectedGroupId(undefined);
    setSelectedNodeIds(noNodeIds);
    setSourceId(undefined);
    if (comment.diagramId === shownId) setComment({ diagramId, view: closedCommentView });
  }

  return {
    changeCommentView: (view: CommentView) => {
      setComment({ diagramId, view });
    },
    /** 元に戻す・やり直すでは、シーケンス図で選んでいるものを残す。 */
    clear: () => {
      setSelectedElement(undefined);
      setElementSelection(undefined);
    },
    clearElementSelection: () => {
      setElementSelection(undefined);
    },
    commentView: comment.diagramId === diagramId ? comment.view : closedCommentView,
    elementSelection,
    isSourceShown: sourceId !== undefined && sourceId === diagramId,
    /** 図の会話を開く。まだ出ていない図なら、出たときに開く。 */
    requestThread: (requestedId: string, id: CommentId, isFocusKept: boolean) => {
      setSourceId(undefined);
      setComment({
        diagramId: requestedId,
        view: { id, isFocusKept, isRequested: true, kind: "thread" },
      });
    },
    selectElement: (selection: ElementSelection) => {
      setElementSelection(selection);
    },
    selectedElement,
    selectedGroupId,
    /** フローチャートで選んでいるノード。まとめて選んだものも含む。 */
    selectedNodeIds,
    selectGroup: (groupId?: string) => {
      setSelectedGroupId(groupId);
    },
    selectInSequence: (selection: SequenceSelection) => {
      setSequenceSelection(selection);
    },
    selectNodes: (ids: readonly string[]) => {
      setSelectedNodeIds((current) =>
        current.length === ids.length && current.every((id, index) => id === ids[index])
          ? current
          : ids,
      );
    },
    sequenceSelection,
    /** 元のファイルの中身と、ふつうの表示を切り替える。見えなくなる選択とコメントは閉じる。 */
    toggleSource: () => {
      setSourceId((current) => (current === diagramId ? undefined : diagramId));
      setSelectedElement(undefined);
      setElementSelection(undefined);
      setSequenceSelection(undefined);
      setSelectedGroupId(undefined);
      setSelectedNodeIds(noNodeIds);
      setComment({ diagramId, view: closedCommentView });
    },
    setSelectedElement: (element?: SelectedElement) => {
      setSelectedElement(element);
    },
  };
}

export type PaneSelection = ReturnType<typeof usePaneSelection>;
