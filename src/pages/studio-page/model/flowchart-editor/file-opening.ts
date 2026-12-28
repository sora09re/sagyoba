import type {
  StudioFile,
  StudioFileRepository,
  StudioFileSummary,
} from "../../../../features/studio-file";
import { toFileName } from "../file-sync/file-identity";
import type { SideDocument } from "./use-side-document";

type SelectFile = (id: string | undefined) => Promise<void>;

/** 左で開くものを選ぶ操作。 */
export function createMainOpening({
  repository,
  selectedStudioFile,
  setSelectedStudioFile,
  side,
}: {
  readonly repository: StudioFileRepository;
  readonly selectedStudioFile: StudioFile | undefined;
  readonly setSelectedStudioFile: (diagram: StudioFile | undefined) => void;
  readonly side: SideDocument;
}) {
  /** 図を左で開く。undefined なら、どの図も開いていない状態にする。 */
  const selectFile: SelectFile = async (id) => {
    if (id !== undefined && id === side.document?.id) {
      // 右のものを左で開くときは、左右を入れ替える。
      setSelectedStudioFile(side.document);
      side.show(selectedStudioFile);
      side.setIsActive(false);
      return;
    }
    const diagram = id === undefined ? undefined : await repository.get(id);
    setSelectedStudioFile(diagram);
    side.setIsActive(false);
  };
  /** 左のものを閉じ、右に並べていたものだけを開いたままにする。 */
  const closeMain = () => {
    if (side.document === undefined) return;
    setSelectedStudioFile(side.document);
    side.close();
  };

  return { closeMain, selectFile };
}

/** ノートのリンクから、同じフォルダのファイルを開く。開けるファイルがなければ false。 */
export function createFileLinks(
  studioFiles: readonly StudioFileSummary[],
  {
    selectFile,
    selectedStudioFile,
    side,
  }: {
    readonly selectFile: SelectFile;
    readonly selectedStudioFile: StudioFile | undefined;
    readonly side: SideDocument;
  },
) {
  /** ノートのリンクから、同じフォルダのファイルを開く。 */
  const openFile = (name: string): boolean => {
    const linked = studioFiles.find((diagram) => toFileName(diagram.id) === name);
    if (linked !== undefined) void selectFile(linked.id);
    return linked !== undefined;
  };

  /** 右のノートのリンクは、左で開いているものでなければ右で開く。 */
  const openFileInSide = (name: string): boolean => {
    const linked = studioFiles.find((diagram) => toFileName(diagram.id) === name);
    if (linked === undefined) return false;
    if (linked.id !== selectedStudioFile?.id) void side.open(linked.id);
    return true;
  };

  return { openFile, openFileInSide };
}
