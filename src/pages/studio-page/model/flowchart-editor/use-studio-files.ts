import { useEffect, useState } from "react";
import type { StudioFile, StudioFileSummary } from "../../../../entities/flowchart";
import {
  createIndexedDbFileRepository,
  generateDiagramMermaid,
  toStudioFileSummary,
} from "../../../../entities/flowchart";
import { useFileSync, useFileSyncSession } from "../file-sync/use-file-sync";
import { readLastOpenedFile, readSideDocumentId } from "../last-opened-file";
import { markFileOpened, useNewFileNotice } from "../new-files";
import { useFileDeletion } from "./use-file-deletion";
import { useDiagramEditors } from "./use-diagram-editors";
import { createFileCreation } from "./file-creation";
import { createFileSaver } from "./file-saving";
import { createFileLinks, createMainOpening } from "./file-opening";
import { useSideDocument, useSideState, type SideDocument } from "./use-side-document";

const fileRepository = createIndexedDbFileRepository();

export function useStudioFiles() {
  const [studioFiles, setStudioFiles] = useState<readonly StudioFileSummary[]>([]);
  const [selectedStudioFile, setSelectedStudioFile] = useState<StudioFile | undefined>();

  const syncSession = useFileSyncSession();
  const sideState = useSideState();
  const isLoaded = useInitialFile(setStudioFiles, setSelectedStudioFile, sideState.setOpened);

  /** 保存した図を一覧に入れ、左右のどちらかで開いていれば、新しいものに替える。 */
  const showSaved = (saved: StudioFile) => {
    setStudioFiles((currentFiles) => upsertFileSummary(currentFiles, saved));
    setSelectedStudioFile((current) => (current?.id === saved.id ? saved : current));
    sideState.replace(saved);
  };
  const showNewFile = (diagram: StudioFile) => {
    showSaved(diagram);
    setSelectedStudioFile(diagram);
  };
  const { changesNotice, session } = syncSession.controller;
  const saveDiagram = createFileSaver({
    changesNotice,
    onSaved: showSaved,
    repository: fileRepository,
    session,
  });
  const editors = useDiagramEditors(selectedStudioFile, saveDiagram);
  const side = useSideDocument({
    state: sideState,
    repository: fileRepository,
    saveDiagram,
    selectedId: selectedStudioFile?.id,
  });

  const { deletedFileNames, removeFiles, ...deletionActions } = useFileDeletion({
    controller: syncSession.controller,
    repository: fileRepository,
    selectedStudioFile,
    setStudioFiles,
    setSelectedStudioFile,
    side,
  });

  const creation = createFileCreation({
    controller: syncSession.controller,
    deletedFileNames,
    onCreated: showNewFile,
    inSide: { besideId: selectedStudioFile?.id, open: toSideOpener(showSaved, side) },
    repository: fileRepository,
    studioFiles,
  });

  const main = createMainOpening({
    repository: fileRepository,
    selectedStudioFile,
    setSelectedStudioFile,
    side,
  });
  const newFileNotice = useNewFileNotice(selectedStudioFile?.id, side.opened?.id, main.selectFile);
  const fileSync = useFileSync(syncSession, {
    applyToSelected: editors.applyDiagramUpdate,
    studioFiles,
    isLoaded,
    onFileSaved: (diagram, shouldOpen) => {
      (shouldOpen ? showNewFile : showSaved)(diagram);
    },
    onFileCreated: newFileNotice.addNewFile,
    onFilesRemoved: removeFiles,
    onOpenStudioFile: main.selectFile,
    repository: fileRepository,
    selectedStudioFile,
    side,
  });

  return {
    ...createFileLinks(fileSync.listedFiles, { ...main, selectedStudioFile, side }),
    ...creation,
    ...deletionActions,
    studioFiles: fileSync.listedFiles,
    fileSync,
    mermaidCode: toCode(selectedStudioFile),
    ...main,
    selectedStudioFile,
    ...editors,
    newFileNotice,
    side,
  };
}

/** 新しく作ったものを一覧に入れ、右に開いて、すぐ編集できるようにする。 */
function toSideOpener(showSaved: (file: StudioFile) => void, side: SideDocument) {
  return (file: StudioFile) => {
    showSaved(file);
    side.show(file);
    side.setIsActive(true);
  };
}

function toCode(file: StudioFile | undefined): string {
  return file === undefined ? "" : generateDiagramMermaid(file);
}

function upsertFileSummary(
  studioFiles: readonly StudioFileSummary[],
  diagram: StudioFile,
): readonly StudioFileSummary[] {
  const summary = toStudioFileSummary(diagram);
  const nextFiles = [summary, ...studioFiles.filter((candidate) => candidate.id !== summary.id)];

  return nextFiles.toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

async function loadInitialFile(): Promise<{
  readonly studioFiles: readonly StudioFileSummary[];
  readonly selectedStudioFile: StudioFile | undefined;
  /** 右に並べていたもの。読み直しても、開いたままにする。 */
  readonly sideFile: StudioFile | undefined;
}> {
  const studioFiles = await fileRepository.list();
  const sideId = readSideDocumentId();
  const sideFile = sideId === undefined ? undefined : await fileRepository.get(sideId);

  if (studioFiles.length === 0) {
    return {
      studioFiles,
      selectedStudioFile: undefined,
      sideFile,
    };
  }

  return {
    studioFiles,
    selectedStudioFile: await fileRepository.get(
      (studioFiles.find(({ id }) => id === readLastOpenedFile()) ?? studioFiles[0]).id,
    ),
    sideFile,
  };
}

function useInitialFile(
  setStudioFiles: (studioFiles: readonly StudioFileSummary[]) => void,
  setSelectedStudioFile: (diagram: StudioFile | undefined) => void,
  setSideFile: (diagram: StudioFile | undefined) => void,
): boolean {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isActive = true;

    void loadInitialFile().then((initialFileState) => {
      if (!isActive) {
        return;
      }

      setStudioFiles(initialFileState.studioFiles);
      setSelectedStudioFile(initialFileState.selectedStudioFile);
      setSideFile(initialFileState.sideFile);
      if (initialFileState.sideFile !== undefined) markFileOpened(initialFileState.sideFile.id);
      setIsLoaded(true);
    });

    return () => {
      isActive = false;
    };
  }, [setStudioFiles, setSelectedStudioFile, setSideFile]);

  return isLoaded;
}
