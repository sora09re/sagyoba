import { useEffect, useState, type RefObject } from "react";
import type { ShownSelection } from "../../../../shared/ui/comment-ports";
import { quoteChangeEvent } from "./quote-events";
import { readShownSelection } from "./quotes";

/** 選んだ文のそばにボタンを出すための、今の選択。選び終わるまでは undefined。 */
export function useShownSelection(
  surfaceRef: RefObject<HTMLElement | null>,
  isEnabled: boolean,
): ShownSelection | undefined {
  const [selection, setSelection] = useState<ShownSelection>();

  useEffect(() => {
    const surface = surfaceRef.current;
    const stop = new AbortController();
    let frame = 0;
    let isPressing = false;
    const read = () => {
      cancelAnimationFrame(frame);
      // 選択が書く欄に届いてから読む。
      frame = requestAnimationFrame(() => {
        setSelection(
          surface === null || isPressing || !isEnabled ? undefined : readShownSelection(surface),
        );
      });
    };
    const press = ({ target }: PointerEvent) => {
      // コメントのボタンを押したときは選び直しではない。消すと、離したときに押したことにならない。
      if (target instanceof Element && target.closest(".comment-layer") !== null) return;
      isPressing = true;
      read();
    };
    const release = () => {
      isPressing = false;
      read();
    };
    const { signal } = stop;
    surface?.addEventListener("pointerdown", press, { signal });
    surface?.addEventListener("scroll", read, { capture: true, signal });
    surface?.addEventListener(quoteChangeEvent, read, { signal });
    window.addEventListener("pointerup", release, { signal });
    window.addEventListener("pointercancel", release, { signal });
    window.addEventListener("resize", read, { signal });
    document.addEventListener("selectionchange", read, { signal });
    return () => {
      cancelAnimationFrame(frame);
      stop.abort();
    };
  }, [isEnabled, surfaceRef]);

  return selection;
}
