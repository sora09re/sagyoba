import { useStudioStateReport } from "./use-studio-state-report";
import { useHistoryShortcuts } from "../flowchart-editor/use-history-shortcuts";
import type { StudioFilesState, StudioPane } from "./use-studio-pane";

/** 左右のうち、最後に触ったほうの様子を AI に知らせ、「元に戻す」などのキーを効かせる。 */
export function useActivePane(
  { commentLogs, isConnected }: StudioFilesState["fileSync"],
  { filesState: { fileSync, selectedStudioFile }, history, selected }: StudioPane,
): void {
  useStudioStateReport({
    commentLogs,
    diagram: selectedStudioFile,
    file: fileSync.fileName,
    path: fileSync.filePath,
    isConnected,
    selected,
  });
  useHistoryShortcuts({
    onRedo: history.redoAndClearSelection,
    onUndo: history.undoAndClearSelection,
  });
}
