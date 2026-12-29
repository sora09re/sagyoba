import { useState } from "react";
import type { Subfolder } from "#shared/folders.ts";
import { t } from "../../../../shared/lib/i18n";
import type { FolderNaming } from "../../model/workspace/file-tree";
import type { FileListFolders } from "./use-file-list";

type SyncedFolders = Pick<FileListFolders, "canChange" | "change" | "directoryKey" | "layout"> & {
  /** フォルダを変えられなかったことを知らせる。 */
  readonly fail: (message: string) => void;
};

/** 左のメニューで、名前を入力しているフォルダと、「新規作成」で作る先のフォルダ。 */
export function usePanelFolders(folders: SyncedFolders, openCreateDialog: () => void) {
  const [createFolder, setCreateFolder] = useState<Subfolder>();
  const [naming, setNaming] = useState<FolderNaming>();
  const startCreating = (folder?: Subfolder) => {
    setCreateFolder(folder);
    openCreateDialog();
  };
  const list: FileListFolders = {
    ...folders,
    naming,
    onCreateFile: startCreating,
    onInvalidName: () => {
      folders.fail(t("この名前はフォルダに使えません。"));
    },
    setNaming,
  };

  return {
    createFolder,
    list,
    startAdding: () => {
      setNaming({ kind: "create", parent: undefined });
    },
    startCreating,
  };
}
