import { useLayoutEffect, useState } from "react";
import type { StudioFile } from "../../../../entities/flowchart";
import type { AppliedChanges } from "./applied-changes-notice";
import type { CommentLogs } from "./comment-log-store";
import { toFilePath, toSyncedFileName } from "./file-identity";
import type { FileSyncProblem } from "./file-sync-entry";
import { toListedFiles, toOpenedSource, type ReceivedFiles } from "./listed-files";
import {
  sendAiCall,
  sendAiCallLimit,
  sendAiDismissal,
  sendAiFolderChange,
  sendAiInstructions,
  sendAppUpdate,
  sendUpdateCheck,
  sendDelayedCommentChange,
  sendRestoredComments,
  sendScheduleChange,
  sendTrashChange,
  sendFileDelete,
  sendFolderChange,
} from "./file-sync-transport";
import { toRepeatedFiles, toUnreadableFiles } from "./unreadable-files";
import { useConnection, type Connection } from "./use-connection";
import {
  createSessionController,
  type SessionController,
  type UseFileSyncInput,
} from "./session-controller";

const noChangedElements = { edgeIds: [], groupIds: [], nodeIds: [] } as const;

/** 同期の本体と、画面に出す状態。図の保存や編集より先に作り、useFileSync で画面につなぐ。 */
export function useFileSyncSession() {
  const [problems, setProblems] = useState<ReadonlyMap<string, FileSyncProblem>>(new Map());
  const [applied, setApplied] = useState<AppliedChanges | undefined>();
  const [commentLogs, setCommentLogs] = useState<CommentLogs>(new Map());
  const [receivedFiles, setReceivedFiles] = useState<ReceivedFiles>(new Map());
  const [controller] = useState(() =>
    createSessionController(setProblems, setApplied, setCommentLogs),
  );

  return { applied, commentLogs, controller, receivedFiles, problems, setReceivedFiles };
}

/** .mmd ファイルとの同期を、画面の状態につなぐ。同期のサーバーがないときは何もしない。 */
export function useFileSync(
  {
    applied,
    commentLogs,
    controller,
    receivedFiles,
    problems,
    setReceivedFiles,
  }: ReturnType<typeof useFileSyncSession>,
  input: UseFileSyncInput,
) {
  const { selectedStudioFile, side } = input;
  const { session, setInput } = controller;
  // 同期の処理は描画の外で進むので、いつも最新の画面の状態を読めるようにする。
  useLayoutEffect(() => {
    setInput(input);
  }, [input, setInput]);
  const [folderFailure, setFolderFailure] = useState<string>();
  const connection = useConnection(controller, input, setReceivedFiles, setFolderFailure);
  const { ai, directoryKey, isConnected, connectionProblem, unconfirmed } =
    toShownConnection(connection);
  // session の中身が変わっても描き直されないので、つながったことを表す画面の状態から求める。
  const toOpenedFile = (diagram: StudioFile | undefined) => {
    const id = diagram?.id ?? "";
    const changes = applied?.id === id ? applied.changes : undefined;
    const fileName = toSyncedFileName(id, directoryKey);
    return {
      changes,
      fileName,
      /** 図のフォルダから見た、ファイルの場所。 */
      filePath: toFilePath(connection.server?.layout, fileName),
      highlight: changes ?? noChangedElements,
      problem: problems.get(id),
      resolveWithDiagram: () => {
        if (diagram !== undefined) session.keepDiagram(diagram);
      },
      resolveWithFile: () => {
        void session.keepFile(id);
      },
      ...toOpenedSource(session, { fileName, id, receivedFiles, setReceivedFiles }),
    };
  };
  const selectedFile = toOpenedFile(selectedStudioFile);
  const sideFile = toOpenedFile(side.document);

  return {
    ai,
    answerStore: controller.answerStore,
    applied,
    ...selectedFile,
    changesNotice: controller.changesNotice,
    commentLogs,
    commentLogStore: controller.commentLogStore,
    runArrivals: controller.runArrivals,
    /** 参照している所や、検索の言葉を探すための、届いた全部のファイル。 */
    receivedFiles,
    /** 図のフォルダの中のフォルダ。一度もつながっていなければ、layout がない。 */
    folders: {
      canChange: isConnected,
      change: sendFolderChange,
      directoryKey,
      fail: setFolderFailure,
      failure: folderFailure,
      forgetFailure: () => {
        setFolderFailure(undefined);
      },
      layout: connection.server?.layout,
    },
    isConnected,
    /** refused は、一度もつながっていない。lost は、途中で切れた。 */
    connectionProblem,
    listedFiles: toListedFiles(input.studioFiles, { commentLogs, directoryKey, receivedFiles }),
    /** 右に並べて開いているものの、ファイルの状態。 */
    sideFile,
    /** AI に渡す前に、人が確かめるのを待っている会話。 */
    unconfirmed,
    unreadableFiles: [
      ...toUnreadableFiles(problems, input.studioFiles, directoryKey),
      ...toRepeatedFiles(connection.server?.layout),
    ],
  };
}

/** 図を消したとき、同期するファイルと、コメントや HTML の中で選んだものもごみ箱のフォルダに移す。返した関数で、すべて元に戻す。 */
export function forgetSyncedFile(
  { answerStore, commentLogStore, session }: SessionController,
  id: string,
): (diagram: StudioFile) => void {
  const name = session.files.toSyncedName(id);
  if (name === undefined) return () => {};
  const restoreFile = session.forget(id);
  const comments = commentLogStore.read(name);
  const answers = answerStore.read(name);
  sendFileDelete(name);
  answerStore.forget(name);
  return (diagram) => {
    restoreFile(diagram);
    if (comments !== "") sendRestoredComments({ name, text: comments });
    if (Object.keys(answers).length > 0) answerStore.write({ answers, name });
  };
}

/** つながっているかどうかで変わる、画面に出すもの。 */
function toShownConnection({ hasFailed, isConnected, server }: Connection) {
  // 一度もつながっていないうちは、切れたとは言わない。
  if (server === undefined) {
    return {
      isConnected,
      connectionProblem: hasFailed ? ("refused" as const) : undefined,
      unconfirmed: [],
    };
  }
  const {
    ais,
    calls,
    delayedComments,
    directory,
    directoryKey,
    instructions,
    interrupted,
    reviewDrafts,
    schedules,
    unconfirmed,
    update,
    updateCheck,
  } = server;
  // 切れているあいだは、AI がいるか分からない。
  if (!isConnected)
    return {
      directoryKey,
      isConnected,
      connectionProblem: "lost" as const,
      unconfirmed: [],
    };
  return {
    ai: {
      calls,
      delayedComments,
      directory,
      instructions,
      interrupted,
      onCall: sendAiCall,
      onChangeDelayedComment: sendDelayedCommentChange,
      onChangeFolder: sendAiFolderChange,
      onChangeLimit: sendAiCallLimit,
      onChangeInstructions: sendAiInstructions,
      onChangeSchedule: sendScheduleChange,
      onChangeTrash: sendTrashChange,
      onDismiss: sendAiDismissal,
      onCheckUpdate: sendUpdateCheck,
      onUpdate: sendAppUpdate,
      presence: ais,
      reviewDrafts,
      schedules,
      update,
      updateCheck,
    },
    directoryKey,
    isConnected,
    connectionProblem: undefined,
    unconfirmed,
  };
}
