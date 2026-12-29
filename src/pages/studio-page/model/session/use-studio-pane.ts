import { toSelectedElementActions } from "../flowchart-editor/selected-element-actions";
import type { useStudioFiles } from "./use-studio-files";
import { closedCommentView } from "../comments/comment-view";
import { toEditedElementId } from "../studio-tools/edited-element";
import { usePaneSelection } from "../studio-tools/use-pane-selection";

export type StudioFilesState = ReturnType<typeof useStudioFiles>;
export type StudioPane = ReturnType<typeof useStudioPane>;

/** 左右の画面の1つ。開いている図と、その編集・履歴・選んでいるものをまとめて持つ。 */
export function useStudioPane(filesState: StudioFilesState) {
  const { addNode, connectElements, redo, removeEdge, removeElements, removeNode, undo } =
    filesState;
  const selected = usePaneSelection(filesState.selectedStudioFile?.id);
  const editedId = toEditedElementId(filesState.selectedStudioFile, selected);
  // 選択を外したら編集を閉じ、次に選んだときは、またボタンから始める。
  if (selected.commentView.kind === "edit" && editedId === undefined)
    selected.changeCommentView(closedCommentView);

  return {
    /** 図の上で編集できる、選んでいる要素。 */
    editedId,
    filesState,
    history: {
      clearSelection: selected.clear,
      redoAndClearSelection: () => {
        selected.clear();
        void redo();
      },
      undoAndClearSelection: () => {
        selected.clear();
        void undo();
      },
    },
    selected,
    selection: toSelectedElementActions({
      addNode,
      connectElements,
      onSelectElement: selected.setSelectedElement,
      removeEdge,
      removeElements,
      removeNode,
      selectedElement: selected.selectedElement,
    }),
  };
}

/** 右に並べて開いているものを、左と同じ形にする。左と同じ部品で編集できるようになる。 */
export function toSideFilesState(filesState: StudioFilesState): StudioFilesState {
  const { fileSync, openFileInSide, side } = filesState;
  const { editors, mermaidCode } = side;
  return {
    ...filesState,
    ...editors,
    fileSync: {
      ...fileSync,
      ...fileSync.sideFile,
      // 切れたことは、左の知らせで1回だけ伝える。
      connectionProblem: undefined,
    },
    mermaidCode,
    openFile: openFileInSide,
    selectedStudioFile: side.document,
  };
}
