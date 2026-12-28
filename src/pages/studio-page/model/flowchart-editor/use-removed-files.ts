import { useState } from "react";
import type {
  StudioFile,
  StudioFileRepository,
  StudioFileSummary,
} from "../../../../features/studio-file";
import type { SideDocument } from "./use-side-document";

type UseRemovedFilesInput = {
  /** 今のフォルダのファイルか。開いていたものが消えたとき、代わりに開くものを選ぶ。 */
  readonly canOpen: (id: string) => boolean;
  readonly repository: StudioFileRepository;
  readonly selectedId: string | undefined;
  readonly setSelectedStudioFile: (
    update: (current: StudioFile | undefined) => StudioFile | undefined,
  ) => void;
  readonly setStudioFiles: (studioFiles: readonly StudioFileSummary[]) => void;
  readonly side: Pick<SideDocument, "closeRemoved" | "opened">;
};

/** ほかの場所で消されたファイルの図を、確かめずに画面からも消す。開いていたものだけは、閉じたことを知らせる。 */
export function useRemovedFiles({
  canOpen,
  repository,
  selectedId,
  setSelectedStudioFile,
  setStudioFiles,
  side,
}: UseRemovedFilesInput) {
  const [closedTitle, setClosedTitle] = useState<string>();

  return {
    notice: {
      close: () => {
        setClosedTitle(undefined);
      },
      title: closedTitle,
    },
    removeFiles: async (ids: readonly string[]) => {
      const openedId = [selectedId, side.opened?.id].find(
        (id) => id !== undefined && ids.includes(id),
      );
      const closed = openedId === undefined ? undefined : await repository.get(openedId);
      await Promise.all(ids.map((id) => repository.delete(id)));
      const nextFiles = await repository.list();
      const next = nextFiles.find(({ id }) => canOpen(id));
      const nextFile = next === undefined ? undefined : await repository.get(next.id);

      setStudioFiles(nextFiles);
      side.closeRemoved(ids);
      // 続けて消えたときも正しく移れるよう、その時に開いているもので決める。
      setSelectedStudioFile((current) =>
        current !== undefined && ids.includes(current.id) ? nextFile : current,
      );
      if (closed !== undefined) setClosedTitle(closed.title);
    },
  };
}
