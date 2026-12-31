import { useEffect, useEffectEvent, useState, type Dispatch, type SetStateAction } from "react";
import { forEachInOrder } from "#shared/in-order.ts";
import type { AiConnections, SyncedAnswers, SyncedFiles } from "#shared/sync-protocol.ts";
import { isListed, toSyncedFileId } from "./file-identity";
import { connectFileSync } from "./file-sync-transport";
import { withoutFile, type ReceivedFiles } from "./listed-files";
import { receiveServerVersion } from "./reload-for-update";
import type { SessionController, UseFileSyncInput } from "./session-controller";
import { readTableTitle } from "./table-title";

/** つないだサーバーから届いたこと。切れても、最後のものを覚えておく。一度もつながっていなければ undefined。 */
export type Connection = {
  /** つなごうとして、断られたか、相手がいなかった。 */
  readonly hasFailed: boolean;
  readonly isConnected: boolean;
  readonly server:
    | (AiConnections & Pick<SyncedFiles, "directory" | "directoryKey" | "layout">)
    | undefined;
};

const notConnected: Connection = { hasFailed: false, isConnected: false, server: undefined };

/** 保存済みの図を読み終えたら、同期のサーバーにつなぐ。 */
export function useConnection(
  { answerStore, commentLogStore, runArrivals, session }: SessionController,
  input: UseFileSyncInput,
  setReceivedFiles: Dispatch<SetStateAction<ReceivedFiles>>,
  setFolderFailure: (message: string) => void,
): Connection {
  const { studioFiles, isLoaded } = input;
  const [connection, setConnection] = useState(notConnected);
  const getKnownIds = useEffectEvent(() => studioFiles.map((diagram) => diagram.id));
  const leaveOtherDirectory = useEffectEvent((files: SyncedFiles) => openListedFile(input, files));

  useEffect(() => {
    const enqueue = createTaskQueue();
    const disconnect = isLoaded
      ? connectFileSync({
          onAnswers: toAnswersReceiver({ answerStore, session }, enqueue),
          onChanged: (file) => {
            setReceivedFiles((received) => new Map(received).set(file.name, file));
            enqueue(() => session.receiveFile(file));
          },
          onComments: commentLogStore.write,
          onDisconnected: () => {
            setConnection((current) =>
              Object.assign({}, current, { hasFailed: true, isConnected: false }),
            );
            enqueue(() => {
              session.disconnect();
            });
          },
          onFiles: (files) => {
            answerStore.receiveAll(files.answers);
            commentLogStore.replaceAll(files.comments);
            setReceivedFiles(new Map(files.files.map((file) => [file.name, file])));
            enqueue(async () => {
              session.files.receiveLayout(files.layout);
              await receiveFiles(session, files, getKnownIds());
              setConnection({ hasFailed: false, isConnected: true, server: toServer(files) });
              runArrivals.receive(files.schedules.runs);
              await leaveOtherDirectory(files);
            });
          },
          onFolderFailed: ({ message }) => {
            setFolderFailure(message);
          },
          onLayout: (layout) => {
            enqueue(() => {
              session.files.receiveLayout(layout);
              setConnection((current) => withServer(current, { layout }));
            });
          },
          onPresence: (connections) => {
            // 一覧より先に届いても上書きされないよう、同じ順番の列に並べる。
            enqueue(() => {
              setConnection((current) => withServer(current, connections));
              runArrivals.receive(connections.schedules.runs);
            });
          },
          onRemoved: ({ name }) => {
            setReceivedFiles((received) => withoutFile(received, name));
            enqueue(() => session.receiveRemoval(name));
          },
          onVersion: receiveServerVersion,
          onWritten: (result) => {
            enqueue(() => session.receiveWriteResult(result));
          },
        })
      : undefined;

    return () => {
      disconnect?.();
    };
  }, [
    answerStore,
    commentLogStore,
    isLoaded,
    runArrivals,
    session,
    setReceivedFiles,
    setFolderFailure,
  ]);

  return connection;
}

/** 一覧と一緒に届いたもののうち、つながりの状態として覚えておくもの。 */
function toServer({
  answers: _answers,
  comments: _comments,
  files: _files,
  ...server
}: SyncedFiles): NonNullable<Connection["server"]> {
  return server;
}

/** 渡した順に1つずつ処理する。 */
function createTaskQueue(): (task: () => Promise<void> | void) => void {
  let queue: Promise<void> = Promise.resolve();
  return (task) => {
    queue = queue.then(task).catch((error: unknown) => {
      console.error(error);
    });
  };
}

/** 届いたものを残し、表の名前が変わっていれば、画面にも出す。同じなら、保存中の新しい名前を戻さないよう何もしない。 */
export function toAnswersReceiver(
  { answerStore, session }: Pick<SessionController, "answerStore" | "session">,
  enqueue: ReturnType<typeof createTaskQueue>,
) {
  return (answers: SyncedAnswers) => {
    const before = readTableTitle(answerStore, answers.name);
    answerStore.receive(answers);
    if (readTableTitle(answerStore, answers.name) === before) return;
    enqueue(() => session.files.showTableTitle(answers.name));
  };
}

/** 今あるファイルを読み、画面を閉じているあいだに変わった、表の名前も合わせる。 */
async function receiveFiles(
  session: SessionController["session"],
  files: SyncedFiles,
  knownIds: readonly string[],
): Promise<void> {
  await session.receiveFiles(files, knownIds);
  await forEachInOrder(files.files, async ({ name }) => {
    // 開いている表の編集と重ならないよう、順に合わせる。
    await session.files.showTableTitle(name);
  });
}

/** 届いたところだけを替える。まだ一覧が届いていなければ、何もしない。 */
function withServer(
  { hasFailed, isConnected, server }: Connection,
  changes: Partial<NonNullable<Connection["server"]>>,
): Connection {
  return { hasFailed, isConnected, server: server && Object.assign({}, server, changes) };
}

/** 別のフォルダの図を開いたままなら、今のフォルダの最初の図に替える。 */
async function openListedFile(
  { onOpenStudioFile, selectedStudioFile }: UseFileSyncInput,
  { directoryKey, files }: SyncedFiles,
): Promise<void> {
  if (selectedStudioFile === undefined || isListed(selectedStudioFile.id, directoryKey)) return;
  const [file] = files;
  await onOpenStudioFile(file === undefined ? undefined : toSyncedFileId(directoryKey, file.name));
}
