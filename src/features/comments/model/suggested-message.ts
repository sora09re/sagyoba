import type { CommentThread } from "#shared/comment-log.ts";
import type { CommentId, Suggestion } from "#shared/values.ts";

/** 入力欄に薄く出す、次の一言の候補。id は、候補を添えた返事を指す。 */
export type SuggestedMessage = { readonly id: CommentId; readonly text: Suggestion };

/** 最後の返事に添えた候補。人がもう書いたか、解決した会話では出さない。 */
export function findSuggestedMessage(
  thread: CommentThread | undefined,
): SuggestedMessage | undefined {
  const last = thread?.messages.at(-1);
  if (thread?.isResolved !== false || last?.by !== "ai" || last.suggestion === undefined) {
    return undefined;
  }
  return { id: last.id, text: last.suggestion };
}
