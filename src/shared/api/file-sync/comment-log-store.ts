import type { SyncedComments } from "#shared/sync-protocol.ts";
import { CommentLinesSchema, type CommentLines, type SyncedFileName } from "#shared/values.ts";

export type CommentLogs = ReadonlyMap<SyncedFileName, CommentLines>;
export type CommentLogStore = ReturnType<typeof createCommentLogStore>;

const noLines = CommentLinesSchema.parse("");

export function readLog(logs: CommentLogs, name: SyncedFileName): CommentLines {
  return logs.get(name) ?? noLines;
}

/** 図のファイルごとの、コメントの行。描画の外からも、今の中身を読めるようにする。 */
export function createCommentLogStore(onChange: (logs: CommentLogs) => void) {
  const listeners = new Set<(logs: CommentLogs) => void>();
  let logs: CommentLogs = new Map();
  let hasAll = false;
  const change = (next: CommentLogs) => {
    logs = next;
    onChange(next);
    if (!hasAll) return;
    for (const listener of listeners) listener(next);
  };

  return {
    read: (name: SyncedFileName) => readLog(logs, name),
    replaceAll: (comments: readonly SyncedComments[]) => {
      hasAll = true;
      change(new Map(comments.map(({ name, text }) => [name, text])));
    },
    /** サーバーから届くたびに知らせる。全部のファイルの一覧が届くまでは知らせない。返した関数でやめる。 */
    subscribe: (listener: (logs: CommentLogs) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    write: ({ name, text }: SyncedComments) => {
      change(new Map(logs).set(name, text));
    },
  };
}
