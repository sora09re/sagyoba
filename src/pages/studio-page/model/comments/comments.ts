import type {
  DelayedComment,
  DelayedCommentChange,
  DelayedPlace,
} from "#shared/delayed-comments.ts";
import { toReview, type Review } from "./review";
import {
  sendAiResumption,
  sendCommentConfirmation,
  sendCommentLines,
  sendDelayedCommentChange,
} from "../file-sync/file-sync-transport";
import {
  createThreadId,
  toDeleteLine,
  toReactionLine,
  toReplyLine,
  toResolveLine,
  toResumeLine,
  toThreadLine,
} from "./comment-lines";
import type { CommentLog, CommentTarget, CommentThread } from "#shared/comment-log.ts";
import type { AiPresence, InterruptedThread } from "#shared/sync-protocol.ts";
import type { ConfirmedThread, UnconfirmedThread } from "#shared/unconfirmed-thread.ts";
import {
  CommentTextSchema,
  WrittenAtSchema,
  type AiName,
  type CommentId,
  type SyncedFileName,
} from "#shared/values.ts";
import { readLog, type CommentLogs } from "../file-sync/comment-log-store";
import { readCommentLog, toKnownAiNames } from "./read-comment-log";
import { findFirstToRead, isUnread, markSeen } from "./seen-messages";

export type Comments = CommentLog & {
  /** つながっている AI。対応している AI が今していることを出すのに使う。 */
  readonly ais: readonly AiPresence[];
  /** つながっている AI の名前。コメントで相手を選ぶのに使う。 */
  readonly aiNames: readonly AiName[];
  readonly canSend: boolean;
  /** 後で送るコメントを、取り消すか、すぐに送る。 */
  readonly changeDelayed: (change: DelayedCommentChange) => void;
  /** このファイルの、時刻が来るのを待っているコメント。 */
  readonly delayed: readonly DelayedComment[];
  /** 中身を確かめたので、AI に渡す。 */
  readonly confirm: (thread: ConfirmedThread) => void;
  readonly fileName: SyncedFileName;
  /** このファイルの、AI の作業が途中で止まった会話。 */
  readonly interrupted: readonly InterruptedThread[];
  /** つながっていないものも含む、AI の名前。「@名前」を見分けるのに使う。 */
  readonly knownAiNames: readonly AiName[];
  /** 会話を開いたときに、はじめに見せる発言の番号。 */
  readonly findFirstToRead: (thread: CommentThread) => number;
  /** AI の返事を見た。 */
  readonly markSeen: (threads: readonly CommentThread[]) => void;
  readonly reply: (threadId: CommentId, text: string) => void;
  /** 途中で止まった AI の作業を再開する。 */
  readonly resume: (threadId: CommentId) => void;
  /** まとめて頼むまでためる下書き。差分でなければない。 */
  readonly review?: Review | undefined;
  /** sendAt の時刻に送る。 */
  readonly sendLater: (place: DelayedPlace, text: string, sendAt: Date) => void;
  /** リアクションを付ける。false なら取り消す。 */
  readonly setReaction: (messageId: CommentId, emoji: string, isAdded: boolean) => void;
  /** 会話か、会話の中の1件を消す。false なら元に戻す。 */
  readonly setDeleted: (id: CommentId, isDeleted: boolean) => void;
  readonly setResolved: (threadId: CommentId, isResolved: boolean) => void;
  /** 会話を始める。始めた会話の ID を返す。 */
  readonly start: (on: CommentTarget, text: string) => CommentId;
  /** このファイルの、AI に渡す前に人が確かめるのを待っている会話。 */
  readonly unconfirmed: readonly UnconfirmedThread[];
  /** まだ見ていない AI の返事がある会話。 */
  readonly unreadThreads: readonly CommentThread[];
};

type ToCommentsInput = {
  readonly ais: readonly AiPresence[];
  /** つながっていないあいだは、読めるが書けない。 */
  readonly canSend: boolean;
  readonly delayed: readonly DelayedComment[];
  readonly fileName: SyncedFileName;
  readonly interrupted: readonly InterruptedThread[];
  readonly logs: CommentLogs;
  readonly reviewDrafts: Parameters<typeof toReview>[1];
  readonly seenMessages: ReadonlySet<string>;
  readonly unconfirmed: readonly UnconfirmedThread[];
};

/**
 * ファイルに付いたコメント。
 * 書いた行はサーバーが後ろに足し、AI の行と同じ道で画面に戻ってくる。
 */
export function toComments({
  ais,
  canSend,
  delayed,
  fileName,
  interrupted,
  logs,
  reviewDrafts,
  seenMessages,
  unconfirmed,
}: ToCommentsInput): Comments {
  const log = readCommentLog(fileName, readLog(logs, fileName));
  const aiNames = ais.flatMap(({ name }) => name ?? []);
  return {
    ...log,
    aiNames,
    ais,
    canSend,
    changeDelayed: sendDelayedCommentChange,
    delayed: delayed.filter(({ name }) => name === fileName),
    confirm: sendCommentConfirmation,
    fileName,
    findFirstToRead: (thread) => findFirstToRead(seenMessages, fileName, thread),
    interrupted: interrupted.filter(({ name }) => name === fileName),
    knownAiNames: toKnownAiNames(aiNames, log.threads),
    markSeen: (threads) => {
      markSeen(fileName, threads);
    },
    reply: (threadId, text) => {
      sendCommentLines(fileName, toReplyLine(threadId, text));
    },
    resume: (threadId) => {
      sendAiResumption({
        name: fileName,
        text: toResumeLine(threadId),
        thread: threadId,
      });
    },
    review: fileName.endsWith(".diff") ? toReview(fileName, reviewDrafts) : undefined,
    sendLater: (place, text, sendAt) => {
      sendDelayedCommentChange({
        action: "add",
        comment: {
          id: createThreadId(),
          name: fileName,
          place,
          sendAt: WrittenAtSchema.parse(sendAt.toISOString()),
          text: CommentTextSchema.parse(text),
        },
      });
    },
    setReaction: (messageId, emoji, isAdded) => {
      sendCommentLines(fileName, toReactionLine(messageId, emoji, isAdded));
    },
    setDeleted: (id, isDeleted) => {
      sendCommentLines(fileName, toDeleteLine(id, isDeleted));
    },
    setResolved: (threadId, isResolved) => {
      sendCommentLines(fileName, toResolveLine(threadId, isResolved));
    },
    start: (on, text) => {
      const id = createThreadId();
      sendCommentLines(fileName, toThreadLine(id, on, text));
      return id;
    },
    unconfirmed: unconfirmed.filter(({ name }) => name === fileName),
    unreadThreads: log.threads.filter((thread) => isUnread(seenMessages, fileName, thread)),
  };
}

export type ThreadCounts = { readonly open: number; readonly unread: number };

/** ファイルごとの、解決していない会話と、まだ見ていない AI の返事の数。 */
export function countThreads(
  logs: CommentLogs,
  seenMessages: ReadonlySet<string>,
): ReadonlyMap<string, ThreadCounts> {
  return new Map(
    [...logs].map(([name, text]) => {
      const { threads } = readCommentLog(name, text);
      return [
        name,
        {
          open: threads.filter((thread) => !thread.isResolved).length,
          unread: threads.filter((thread) => isUnread(seenMessages, name, thread)).length,
        },
      ];
    }),
  );
}
