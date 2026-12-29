import type { FolderChange, Subfolder } from "#shared/folders.ts";
import { useClosedFolders } from "../../model/workspace/closed-folders";
import { countThreads } from "../../model/comments/comments";
import { useSeenMessages } from "../../model/comments/seen-messages";
import { useWorkingAis } from "../../model/comments/working-ais";
import type { CommentLogs } from "../../model/file-sync/comment-log-store";
import type { useFileSync } from "../../model/session/use-file-sync";
import { createFolderFinder, type FolderNaming } from "../../model/workspace/file-tree";
import { usePinnedFiles } from "../../model/workspace/pinned-files";
import type { FileRowActions } from "./file-row";
import { useFolderDrag } from "./use-folder-drag";

export type FileListFolders = Pick<
  ReturnType<typeof useFileSync>["folders"],
  "canChange" | "change" | "directoryKey" | "layout"
> & {
  /** 名前を入力しているフォルダ。 */
  readonly naming: FolderNaming | undefined;
  readonly onCreateFile: (folder: Subfolder) => void;
  /** フォルダに使えない名前が入力された。 */
  readonly onInvalidName: () => void;
  readonly setNaming: (naming: FolderNaming | undefined) => void;
};

export type FileListProps = Pick<
  FileRowActions,
  | "onDeleteFile"
  | "onDuplicateFile"
  | "onRenameFile"
  | "onSelectFile"
  | "onToggleSide"
  | "selectedStudioFileId"
  | "sideDocumentId"
  | "studioFiles"
> & {
  readonly commentLogs: CommentLogs;
  readonly folders: FileListFolders;
};

export type FileListActions = ReturnType<typeof useFileList>;

/** 一覧の行とフォルダが使う、今の様子と操作。 */
export function useFileList({ commentLogs, folders, ...props }: FileListProps) {
  const { canChange, directoryKey, layout } = folders;
  const closedFolders = useClosedFolders(directoryKey);
  const change = (request: FolderChange) => {
    // 移した先が閉じていると、消えたように見える。
    if (request.action === "move-file" && request.folder !== undefined)
      closedFolders.setClosed(request.folder, false);
    folders.change(request);
  };

  return {
    ...props,
    ...folders,
    ...closedFolders,
    change,
    commentCounts: countThreads(commentLogs, useSeenMessages()),
    drag: useFolderDrag(canChange, change),
    findFolder: createFolderFinder(layout),
    folders: (layout?.folders ?? []).map(({ path }) => path),
    pinnedIds: usePinnedFiles(),
    workingAis: useWorkingAis(commentLogs),
  };
}
