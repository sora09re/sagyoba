import type { SyncedFile } from "#shared/synced-file.ts";
import { FileTextSchema, type FolderKey, type SyncedFileName } from "#shared/values.ts";
import type { StudioFileSummary } from "../../../../entities/flowchart";
import { readCommentLog } from "../comments/read-comment-log";
import { readLog, type CommentLogs } from "../file-sync/comment-log-store";
import type { FileSyncSession } from "../file-sync/file-sync-session";
import { isListed, toSyncedFileName } from "../file-sync/file-identity";

/** 同期しているフォルダの、サーバーから届いたファイル。 */
export type ReceivedFiles = ReadonlyMap<SyncedFileName, SyncedFile>;

type ListedFilesInput = {
  readonly commentLogs: CommentLogs;
  readonly directoryKey: FolderKey | undefined;
  readonly receivedFiles: ReceivedFiles;
};

export function withoutFile(files: ReceivedFiles, name: SyncedFileName): ReceivedFiles {
  return new Map([...files].filter(([other]) => other !== name));
}

/** 画面で書いた中身に替える。もう別の中身が届いていれば、そちらを残す。 */
function withSource(
  files: ReceivedFiles,
  {
    fileName,
    next,
    shown,
  }: { readonly fileName: SyncedFileName; readonly next: string; readonly shown: string },
): ReceivedFiles {
  const file = files.get(fileName);
  return file?.text === shown
    ? new Map(files).set(fileName, Object.assign({}, file, { text: FileTextSchema.parse(next) }))
    : files;
}

type OpenedSource = {
  readonly fileName: SyncedFileName | undefined;
  readonly id: string;
  readonly receivedFiles: ReceivedFiles;
  readonly setReceivedFiles: (update: (files: ReceivedFiles) => ReceivedFiles) => void;
};

/** 開いているファイルの元の中身と、その書き方。書けたら、サーバーからの知らせを待たずに見せる。 */
export function toOpenedSource(
  session: Pick<FileSyncSession, "writeSource">,
  { fileName, id, receivedFiles, setReceivedFiles }: OpenedSource,
) {
  return {
    source: fileName === undefined ? undefined : receivedFiles.get(fileName)?.text,
    writeSource: async (shown: string, next: string) => {
      const result = await session.writeSource(id, shown, next);
      if (result.kind === "written" && fileName !== undefined)
        setReceivedFiles((received) => withSource(received, { fileName, next, shown }));
      return result;
    },
  };
}

/**
 * 今のフォルダのファイルを、更新の新しい順に並べる。
 * ブラウザに保存した時刻は、画面を閉じているあいだの変更では正しくならないので、ディスクの時刻を使う。
 * 会話のノートは中身が変わらないので、コメントが付いたことも更新とみなす。
 */
export function toListedFiles(
  files: readonly StudioFileSummary[],
  { commentLogs, directoryKey, receivedFiles }: ListedFilesInput,
): readonly StudioFileSummary[] {
  return files
    .filter(({ id }) => isListed(id, directoryKey))
    .map((file) => {
      const name = toSyncedFileName(file.id, directoryKey);
      if (name === undefined) return file;
      const writtenAt = receivedFiles.get(name)?.writtenAt ?? file.updatedAt;
      const updatedAt = toLatest([writtenAt, ...toCommentTimes(commentLogs, name)]);
      return Object.assign({}, file, { updatedAt });
    })
    .toSorted((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
}

function toCommentTimes(logs: CommentLogs, name: SyncedFileName): readonly string[] {
  return readCommentLog(name, readLog(logs, name))
    .threads.flatMap(({ messages }) => messages.map(({ at }) => at))
    .filter((at) => at !== undefined);
}

function toLatest(times: readonly string[]): string {
  return times.reduce((latest, time) => (Date.parse(time) > Date.parse(latest) ? time : latest));
}
