import { useEffect, useState } from "react";
import { writeLastOpenedFile } from "./last-opened-file";
import { createStoredSet } from "../../../shared/lib/storage";

const newFiles = createStoredSet("sagyoba.new-files", 500);

/** フォルダに新しくできて、まだ開いていないファイルの図の ID。 */
export const useNewFiles = newFiles.use;

/** 開いたので、新着の印を外す。 */
export function markFileOpened(id: string): void {
  const current = newFiles.read();
  if (current.has(id)) newFiles.write(new Set([...current].filter((newId) => newId !== id)));
}

/** 新しいファイルの知らせ。知らせが消えても、開くまで一覧の印は残す。 */
export function useNewFileNotice(
  openedId: string | undefined,
  /** 右に並べて開いたもの。 */
  sideId: string | undefined,
  openFile: (id: string) => Promise<void>,
) {
  const [noticedIds, setNoticedIds] = useState<readonly string[]>([]);
  const unopenedIds = useNewFiles();

  useEffect(() => {
    if (openedId === undefined) return;
    writeLastOpenedFile(openedId);
    markFileOpened(openedId);
  }, [openedId]);

  return {
    addNewFile: (id: string) => {
      // 開いた後で、できた知らせが届くこともある。
      if (id === openedId || id === sideId) return;
      // 見ているものがあれば、新しいファイルへは移らず、知らせるだけにする。
      if (openedId === undefined) {
        void openFile(id);
        return;
      }
      newFiles.write(new Set([...newFiles.read(), id]));
      setNoticedIds((ids) => [...ids.filter((noticedId) => noticedId !== id), id]);
    },
    closeNewFileNotice: () => {
      setNoticedIds([]);
    },
    // 右に並べて開いたものも、開いたことになる。右を閉じても、また知らせない。
    noticedIds: noticedIds.filter((id) => id !== openedId && unopenedIds.has(id)),
  };
}
