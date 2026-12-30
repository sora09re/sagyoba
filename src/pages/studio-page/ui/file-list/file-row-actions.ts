import type { FolderChange, Subfolder } from "#shared/folders.ts";
import type { StudioFileSummary } from "../../../../entities/flowchart";
import type { countThreads } from "../../model/comments/comments";
import type { useWorkingAis } from "../../model/comments/working-ais";
import type { FolderDrag } from "./use-folder-drag";

export type FileRowActions = {
  readonly canChange: boolean;
  readonly change: (change: FolderChange) => void;
  readonly commentCounts: ReturnType<typeof countThreads>;
  readonly drag: FolderDrag;
  readonly findFolder: (id: string) => Subfolder | undefined;
  readonly folders: readonly Subfolder[];
  readonly onDeleteFile: (id: string) => void;
  /** 複製して開く。 */
  readonly onDuplicateFile: (id: string) => void;
  readonly onRenameFile: (id: string, title: string) => void;
  readonly onSelectFile: (id: string) => void;
  /** 右に並べて開く。もう開いていれば閉じる。 */
  readonly onToggleSide: (id: string) => void;
  readonly pinnedIds: ReadonlySet<string>;
  readonly selectedStudioFileId: string | undefined;
  /** 右に並べて開いているもの。 */
  readonly sideDocumentId: string | undefined;
  readonly studioFiles: readonly StudioFileSummary[];
  readonly workingAis: ReturnType<typeof useWorkingAis>;
};
