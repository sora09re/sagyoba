import { useEffect, useEffectEvent } from "react";
import type { CommentLogStore } from "../../../../shared/api";
import { readSeenMessages } from "./seen-messages";
import { toUnreadMessages, type UnreadMessage } from "./unread-messages";

/** 画面を開いた後に届いた、まだ見ていない返事だけを、新しい順に伝える。 */
export function useNewReplies(
  store: CommentLogStore,
  onArrive: (replies: readonly UnreadMessage[]) => void,
): void {
  const arrive = useEffectEvent(onArrive);

  useEffect(() => {
    let known: ReadonlySet<string> | undefined;
    return store.subscribe((logs) => {
      const unread = toUnreadMessages(logs, readSeenMessages());
      const before = known;
      known = new Set([...(before ?? []), ...unread.map(({ key }) => key)]);
      // はじめの一覧にあるものは、開く前に届いていた。
      const replies = unread.filter(({ key }) => before?.has(key) === false);
      if (replies.length > 0) arrive(replies);
    });
  }, [store]);
}
