import type { Subfolder } from "#shared/folders.ts";
import type { FolderKey } from "#shared/values.ts";
import { createStoredSet } from "../../../shared/lib/storage";

const closed = createStoredSet("sagyoba.closed-folders", 500);

const toKey = (directoryKey: FolderKey | undefined, folder: Subfolder) =>
  `${directoryKey ?? ""}:${folder}`;

/** 一覧で閉じているフォルダ。このブラウザにだけ残す。 */
export function useClosedFolders(directoryKey: FolderKey | undefined) {
  const keys = closed.use();
  return {
    isClosed: (folder: Subfolder) => keys.has(toKey(directoryKey, folder)),
    setClosed: (folder: Subfolder, isClosed: boolean) => {
      const next = new Set(closed.read());
      if (isClosed) next.add(toKey(directoryKey, folder));
      else next.delete(toKey(directoryKey, folder));
      closed.write(next);
    },
  };
}
