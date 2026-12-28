import { isExpired, type CommentThread } from "#shared/comment-log.ts";
import type { AiName, WrittenAt } from "#shared/values.ts";
import type { CommentLogs } from "../../../../shared/api";
import { useNow } from "./clock";
import { readCommentLog } from "./read-comment-log";

export function useWorkingAis(logs: CommentLogs): ReadonlyMap<string, readonly AiName[]> {
  return findWorkingAis(logs, useNow());
}

/** ファイルごとの、今コメントに対応している AI の名前。いないファイルは入れない。 */
export function findWorkingAis(
  logs: CommentLogs,
  now: WrittenAt,
): ReadonlyMap<string, readonly AiName[]> {
  return new Map(
    [...logs].flatMap(([fileName, text]) => {
      const names = findWorkingAiNames(readCommentLog(fileName, text).threads, now);
      return names === undefined ? [] : [[fileName, names] as const];
    }),
  );
}

/** 会話のどれかに今対応している AI の名前。いなければ undefined。 */
export function findWorkingAiNames(
  threads: readonly CommentThread[],
  now: WrittenAt,
): readonly AiName[] | undefined {
  const names = new Set(threads.flatMap((thread) => findWorkingAi(thread, now) ?? []));
  return names.size === 0 ? undefined : [...names];
}

/** 今この会話に対応している AI の名前。 */
export function findWorkingAi(
  { claim, isResolved }: CommentThread,
  now: WrittenAt,
): AiName | undefined {
  return claim === undefined || isResolved || isExpired(claim, now) ? undefined : claim.name;
}
