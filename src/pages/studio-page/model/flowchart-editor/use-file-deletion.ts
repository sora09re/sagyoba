import { useState, type Dispatch, type SetStateAction } from "react";
import type {
  StudioFile,
  StudioFileRepository,
  StudioFileSummary,
} from "../../../../entities/studio-file";
import { toFileName } from "../file-sync/file-identity";
import type { SessionController } from "../file-sync/session-controller";
import { forgetSyncedFile } from "../file-sync/use-file-sync";
import { useRemovedFiles } from "./use-removed-files";
import type { SideDocument } from "./use-side-document";

type DeletedFile = {
  readonly diagram: StudioFile;
  readonly restoreFile: (diagram: StudioFile) => void;
  readonly wasInSide: boolean;
  readonly wasSelected: boolean;
};

type UseFileDeletionInput = {
  readonly controller: SessionController;
  readonly repository: StudioFileRepository;
  readonly selectedStudioFile: StudioFile | undefined;
  readonly setStudioFiles: (studioFiles: readonly StudioFileSummary[]) => void;
  readonly setSelectedStudioFile: Dispatch<SetStateAction<StudioFile | undefined>>;
  /** 右に並べて開いているもの。 */
  readonly side: Pick<SideDocument, "close" | "closeRemoved" | "opened" | "show">;
};

/** 図を消す。消した図は知らせを閉じるまで覚えておき、新しいものから順に元に戻せる。 */
export function useFileDeletion({
  controller,
  repository,
  selectedStudioFile,
  setStudioFiles,
  setSelectedStudioFile,
  side,
}: UseFileDeletionInput) {
  const [deletedFiles, setDeletedFiles] = useState<readonly DeletedFile[]>([]);
  const latest = deletedFiles.at(-1);
  const removal = useRemovedFiles({
    canOpen: (id) => controller.session.files.toSyncedName(id) !== undefined,
    repository,
    selectedId: selectedStudioFile?.id,
    setSelectedStudioFile,
    setStudioFiles,
    side,
  });

  return {
    deleteFile: async (id: string) => {
      const diagram = await repository.get(id);
      await repository.delete(id);
      const restoreFile = forgetSyncedFile(controller, id);
      const wasSelected = selectedStudioFile === undefined || selectedStudioFile.id === id;
      const wasInSide = side.opened?.id === id;
      // 消したものが右に残って、編集すると戻ってしまうことがないよう、右を閉じる。
      if (wasInSide) side.close();
      const nextFiles = await repository.list();

      if (diagram !== undefined) {
        const deleted = { diagram, restoreFile, wasInSide, wasSelected };
        setDeletedFiles((current) => [...current, deleted]);
      }
      setStudioFiles(nextFiles);
      if (wasSelected) setSelectedStudioFile(await getFirstFile(repository, nextFiles));
    },
    deletedFile: latest?.diagram,
    /** 元に戻せる図のファイルの名前。新しい図には使わない。 */
    deletedFileNames: deletedFiles.flatMap(({ diagram }) => toFileName(diagram.id) ?? []),
    forgetDeletedFiles: () => {
      setDeletedFiles([]);
    },
    removedFileNotice: removal.notice,
    removeFiles: removal.removeFiles,
    restoreDeletedFile: async () => {
      if (latest === undefined) return;
      setDeletedFiles((current) => current.filter((deleted) => deleted !== latest));
      const diagram = await repository.save(latest.diagram);
      latest.restoreFile(diagram);
      setStudioFiles(await repository.list());
      if (latest.wasSelected) setSelectedStudioFile(diagram);
      if (latest.wasInSide) side.show(diagram);
    },
  };
}

async function getFirstFile(
  repository: StudioFileRepository,
  studioFiles: readonly StudioFileSummary[],
): Promise<StudioFile | undefined> {
  const [first] = studioFiles;
  const diagram = first === undefined ? undefined : await repository.get(first.id);

  return diagram;
}
