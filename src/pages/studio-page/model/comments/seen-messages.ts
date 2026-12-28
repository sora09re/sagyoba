import { createStoredSet } from "../../../../shared/lib/storage";
import { isWaitingForUser, type CommentMessage, type CommentThread } from "#shared/comment-log.ts";

const seen = createStoredSet("sagyoba.seen-comments", 500);

/** AI の返事のうち、もう見たもの。 */
export const useSeenMessages = seen.use;
export const readSeenMessages = seen.read;

/** まだ見ていない AI の返事が、最後にある会話。 */
export function isUnread(
  seenMessages: ReadonlySet<string>,
  fileName: string,
  thread: CommentThread,
): boolean {
  return isWaitingForUser(thread) && !seenMessages.has(toSeenKey(fileName, thread));
}

/**
 * 会話を開いたときに、はじめに見せる発言の番号。
 * まだ見ていない AI の返事のうち最初のもの。なければ、いちばん新しい発言。
 */
export function findFirstToRead(
  seenMessages: ReadonlySet<string>,
  fileName: string,
  { id, messages }: Pick<CommentThread, "id" | "messages">,
): number {
  // 自分が書いた所までは、読んでいる。
  const lastRead = messages.findLastIndex(
    (message) => message.by === "user" || seenMessages.has(toMessageKey(fileName, id, message)),
  );
  return Math.min(lastRead + 1, messages.length - 1);
}

export function markSeen(fileName: string, threads: readonly CommentThread[]): void {
  const current = seen.read();
  markMessagesSeen(
    threads
      .filter((thread) => isUnread(current, fileName, thread))
      .map((thread) => toSeenKey(fileName, thread)),
  );
}

export function markMessagesSeen(keys: readonly string[]): void {
  if (keys.length > 0) seen.write(new Set([...seen.read(), ...keys]));
}

/** 会話を複製するとき、写した返事が新しく届いたものに見えないよう、もう見たことにする。 */
export function markCopySeen(copyName: string, threads: readonly CommentThread[]): void {
  markMessagesSeen(
    threads.flatMap(({ id, messages }) => {
      const answer = messages.findLast(({ by }) => by === "ai");
      return answer === undefined ? [] : [toMessageKey(copyName, id, answer)];
    }),
  );
}

/** AI の返事を見分ける目印。返事が増えると変わる。 */
export function toSeenKey(fileName: string, { id, messages }: CommentThread): string {
  return toMessageKey(fileName, id, messages.at(-1));
}

function toMessageKey(
  fileName: string,
  threadId: string,
  message: Pick<CommentMessage, "at" | "id"> | undefined,
): string {
  return [fileName, threadId, message?.id, message?.at].join(" ");
}
