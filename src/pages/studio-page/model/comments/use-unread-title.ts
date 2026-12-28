import type { CommentLogs } from "../../../../shared/api";
import { useEffect } from "react";
import { countThreads } from "./comments";
import { useSeenMessages } from "./seen-messages";

const appTitle = "Sagyoba";

/** 別のタブを見ていても気づけるよう、AI から届いた数をタブの名前に出す。 */
export function useUnreadTitle(logs: CommentLogs): void {
  const counts = countThreads(logs, useSeenMessages());
  const unread = [...counts.values()].reduce((total, count) => total + count.unread, 0);

  useEffect(() => {
    document.title = unread === 0 ? appTitle : `(${unread}) ${appTitle}`;
    return () => {
      document.title = appTitle;
    };
  }, [unread]);
}
