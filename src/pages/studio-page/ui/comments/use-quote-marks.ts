import type { CommentId } from "#shared/values.ts";
import { useEffect, useEffectEvent, type RefObject } from "react";
import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import { htmlPressEvent, quoteChangeEvent } from "@/shared/ui/comment-ports";
import { findPressedComment, markQuotes } from "../quotes/quotes";

type QuoteMarksInput = {
  readonly draft: CommentTarget;
  readonly onOpen: (threadId: CommentId) => void;
  readonly surfaceRef: RefObject<HTMLElement | null>;
  readonly threads: readonly CommentThread[];
};

/** コメントの付いた文に目印を付け、HTML の中の目印を押したら会話を開く。 */
export function useQuoteMarks({ draft, onOpen, surfaceRef, threads }: QuoteMarksInput): void {
  const draftQuote = typeof draft === "object" && "quote" in draft ? draft : undefined;

  const mark = () => {
    markQuotes(surfaceRef.current, threads, draftQuote);
  };
  const markLatest = useEffectEvent(mark);
  const press = useEffectEvent((event: Event) => {
    const surface = surfaceRef.current;
    if (surface === null || !(event instanceof MouseEvent)) return;
    const id = findPressedComment(surface, { x: event.clientX, y: event.clientY });
    if (id !== undefined) onOpen(id);
  });

  // 別のノートを開くと書く欄も作り直されるので、描くたびに合わせる。変わっていなければ何もしない。
  useEffect(() => {
    mark();
  });

  useEffect(() => {
    const surface = surfaceRef.current;
    const stop = new AbortController();
    const { signal } = stop;
    // HTML は、読み込み終わってから目印を付ける。
    surface?.addEventListener(
      quoteChangeEvent,
      () => {
        markLatest();
      },
      { signal },
    );
    surface?.addEventListener(
      htmlPressEvent,
      (event) => {
        press(event);
      },
      { signal },
    );
    return () => {
      stop.abort();
    };
  }, [surfaceRef]);
}
