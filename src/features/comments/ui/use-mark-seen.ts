import { useDocumentVisibility } from "@mantine/hooks";
import { useEffect } from "react";
import type { CommentThread } from "#shared/comment-log.ts";
import type { Comments } from "../model/comments";

/** 開いている会話は、画面が見えているあいだに届いた返事も、見たことにする。 */
export function useMarkSeen(comments: Comments, opened: readonly CommentThread[]): void {
  const isVisible = useDocumentVisibility() === "visible";

  useEffect(() => {
    if (isVisible) comments.markSeen(opened);
  });
}
