import { useState } from "react";
import type { DiffFile } from "#shared/diff-text.ts";
import type { DiffMark } from "../model/diff-line-places";

/** 折りたたんだファイル。コメントを開くと、その行のあるファイルも開く。 */
export function useClosedFiles(files: readonly DiffFile[], marks: readonly DiffMark[]) {
  /** 折りたたんだファイルの名前。AI が差分を作り直しても、同じ名前なら閉じたままにする。 */
  const [closedPaths, setClosedPaths] = useState<ReadonlySet<string>>(new Set());
  const [shownPlace, setShownPlace] = useState<string>();
  const isAllClosed = files.every(({ path }) => closedPaths.has(path));

  // 開いたまま人が折りたたんでも開き直さないよう、開いたコメントが変わったときだけにする。
  const openMark = marks.find(({ isOpen }) => isOpen);
  const openPlace = openMark && `${openMark.fileIndex}:${openMark.from}:${openMark.to}`;
  if (openPlace !== shownPlace) {
    setShownPlace(openPlace);
    const openPath = openMark && files.at(openMark.fileIndex)?.path;
    setClosedPaths((paths) => new Set([...paths].filter((path) => path !== openPath)));
  }

  return {
    closedPaths,
    isAllClosed,
    toggle: (path: string) => {
      setClosedPaths((paths) => {
        const next = new Set(paths);
        if (!next.delete(path)) next.add(path);
        return next;
      });
    },
    toggleAll: () => {
      setClosedPaths(new Set(isAllClosed ? [] : files.map(({ path }) => path)));
    },
  };
}
