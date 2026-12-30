import type { CommentThread } from "#shared/comment-log.ts";
import type { InterruptedThread } from "#shared/sync-protocol.ts";
import type { AiName } from "#shared/values.ts";

/** この会話で、途中で止まったままの AI。その後にだれかが書くか、解決していれば undefined。 */
export function findInterruptedAi(
  interrupted: readonly InterruptedThread[],
  { id, isResolved, messages }: CommentThread,
): AiName | undefined {
  const found = interrupted.find(({ thread }) => thread === id);
  return isResolved || found?.last !== messages.at(-1)?.id ? undefined : found?.ai;
}
