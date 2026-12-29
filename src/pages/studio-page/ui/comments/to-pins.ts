import type { CommentThread } from "#shared/comment-log.ts";
import { findCommentedId } from "../../model/comments/comment-targets";
import type { DiagramElements } from "../../model/workspace/diagram-elements";

export type Pin = {
  /** 付いて動く要素の ID。 */
  readonly anchorId: string;
  /** 同じ要素に付いた印の、左からの順。 */
  readonly stack: number;
  readonly thread: CommentThread;
};

/** 図の要素に付いた、解決していない会話の印。 */
export function toPins(
  elements: DiagramElements,
  threads: readonly CommentThread[] = [],
): readonly Pin[] {
  const counts = new Map<string, number>();
  return threads.flatMap((thread) => {
    const anchorId = thread.isResolved ? undefined : findCommentedId(elements, thread.on);
    if (anchorId === undefined) return [];
    const stack = counts.get(anchorId) ?? 0;
    counts.set(anchorId, stack + 1);
    return [{ anchorId, stack, thread }];
  });
}
