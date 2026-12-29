import { t } from "../../../../shared/lib/i18n";
import {
  importDiagramFile,
  type StudioFile,
  type StudioFileRepository,
  type StudioFileSummary,
} from "../../../../entities/flowchart";
import { createAnswerStore } from "../file-sync/answer-store";
import {
  createAppliedChangesNotice,
  type AppliedChanges,
} from "../file-sync/applied-changes-notice";
import { createCommentLogStore, type CommentLogs } from "../file-sync/comment-log-store";
import type { FileSyncProblem } from "../file-sync/file-sync-entry";
import { FileSyncSession } from "../file-sync/file-sync-session";
import { sendAnswers, sendFileWrite } from "../file-sync/file-sync-transport";
import type { SideDocument } from "./use-side-document";
import { createRunArrivals } from "../schedules/run-arrivals";
import { createSyncRecordStorage } from "../file-sync/sync-record-storage";

type DiagramUpdate = (current: StudioFile | undefined) => StudioFile | undefined;

export type UseFileSyncInput = {
  /** 開いている図に、編集と同じように履歴に残して反映する。 */
  readonly applyToSelected: (update: DiagramUpdate) => Promise<unknown>;
  readonly studioFiles: readonly StudioFileSummary[];
  readonly isLoaded: boolean;
  readonly onFileSaved: (diagram: StudioFile, shouldOpen: boolean) => void;
  /** 同期を始めた後に、新しいファイルができた。 */
  readonly onFileCreated: (id: string) => void;
  /** ほかの場所で消されたファイルの図を、画面からも消す。 */
  readonly onFilesRemoved: (ids: readonly string[]) => Promise<void>;
  /** 図を開く。undefined なら、どの図も開いていない状態にする。 */
  readonly onOpenStudioFile: (id: string | undefined) => Promise<void>;
  readonly repository: StudioFileRepository;
  readonly selectedStudioFile: StudioFile | undefined;
  /** 右に並べて開いているもの。opened は、見えていなくても覚えているもの。 */
  readonly side: Pick<SideDocument, "document" | "editors" | "isActive" | "opened">;
};

export type SessionController = ReturnType<typeof createSessionController>;

type SetProblems = (
  update: (problems: ReadonlyMap<string, FileSyncProblem>) => ReadonlyMap<string, FileSyncProblem>,
) => void;

/** 同期の本体を、画面の状態につなぐ。 */
export function createSessionController(
  setProblems: SetProblems,
  setApplied: (applied: AppliedChanges | undefined) => void,
  setCommentLogs: (logs: CommentLogs) => void,
) {
  const initialInput: UseFileSyncInput | undefined = undefined;
  let latestInput: UseFileSyncInput | undefined = initialInput;
  const readInput = (): UseFileSyncInput => {
    if (latestInput === undefined) throw new Error(t("同期が画面につながっていません。"));
    return latestInput;
  };
  const changesNotice = createAppliedChangesNotice(setApplied);
  const answerStore = createAnswerStore(sendAnswers);

  return {
    answerStore,
    changesNotice,
    commentLogStore: createCommentLogStore(setCommentLogs),
    runArrivals: createRunArrivals(),
    session: new FileSyncSession({
      applyDiagram: (id, update) => applyDiagram(readInput, id, update),
      importText: importDiagramFile,
      onChangesApplied: (id, changes) => {
        changesNotice.show({ changes, id });
      },
      onFileCreated: (id) => {
        readInput().onFileCreated(id);
      },
      onFilesRemoved: (ids) => readInput().onFilesRemoved(ids),
      onProblem: (id, problem) => {
        setProblems((problems) => {
          const next = new Map(problems);
          if (problem === undefined) next.delete(id);
          else next.set(id, problem);
          return next;
        });
      },
      records: createSyncRecordStorage(window.localStorage),
      sendWrite: sendFileWrite,
      tableTitles: answerStore,
    }),
    setInput: (input: UseFileSyncInput) => {
      latestInput = input;
    },
  };
}

async function applyDiagram(
  readInput: () => UseFileSyncInput,
  id: string,
  update: DiagramUpdate,
): Promise<void> {
  const findOpened = () => {
    const { applyToSelected, selectedStudioFile, side } = readInput();
    if (selectedStudioFile?.id === id) return applyToSelected;
    return side.opened?.id === id ? side.editors.applyDiagramUpdate : undefined;
  };
  const stored = findOpened() === undefined ? await readInput().repository.get(id) : undefined;
  // 読んでいるあいだに開かれることもあるので、読んだ後に確かめる。
  const applyToOpened = findOpened();
  if (applyToOpened !== undefined) {
    await applyToOpened(update);
    return;
  }
  const next = update(stored);
  if (next === undefined) return;
  const saved = await readInput().repository.save(next);
  const { onFileSaved, selectedStudioFile } = readInput();
  onFileSaved(saved, selectedStudioFile === undefined || selectedStudioFile.id === id);
}
