import { useEffect, useEffectEvent, type RefObject } from "react";
import type { CommentThread } from "#shared/comment-log.ts";
import type { CommentId } from "#shared/values.ts";
import type { CommentView } from "../model/comment-view";
import { showQuote } from "./quotes/quotes";

/**
 * 通知から開いた会話では、コメントの付いた文も見せる。ファイルが出るまで文がないので、描いた後に動かす。
 * 文を選ぶとフォーカスも移るので、返信の欄がフォーカスを受け取る前に動くよう、吹き出しより前の部品で使う。
 */
export function useRequestedQuote(
  view: CommentView,
  threads: readonly CommentThread[],
  surfaceRef: RefObject<HTMLElement | null>,
): void {
  const show = useEffectEvent((id: CommentId) => {
    const on = threads.find((thread) => thread.id === id)?.on;
    if (typeof on === "object" && "quote" in on) showQuote(surfaceRef.current, on);
  });

  useEffect(() => {
    if (view.kind === "thread" && view.isRequested === true) show(view.id);
  }, [view]);
}
