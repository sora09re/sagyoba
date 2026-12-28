import type { CommentId, SyncedFileName } from "#shared/values.ts";
import { toFileName } from "../model/file-sync/file-identity";
import type { StudioPane } from "../model/studio-tools/use-studio-pane";
import { isTouchScreen } from "../../../shared/ui/layout";

/** ファイルの会話を開く。もう片方で開いているファイルなら、そちらで開く。 */
export function openThread(
  { other, pane }: { readonly other: StudioPane; readonly pane: StudioPane },
  fileName: SyncedFileName,
  threadId: CommentId,
): void {
  const { fileSync, openFile } = pane.filesState;
  const id = fileSync.listedFiles.find((file) => toFileName(file.id) === fileName)?.id;
  if (id === undefined) return;
  const isInOther = id === other.filesState.selectedStudioFile?.id;
  (isInOther ? other : pane).selected.requestThread(id, threadId, isTouchScreen());
  if (!isInOther) openFile(fileName);
}
