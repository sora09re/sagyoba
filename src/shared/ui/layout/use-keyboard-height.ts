import { useEffect, type RefObject } from "react";

/**
 * 画面の下を隠しているキーボードの高さを、--keyboard-height に入れる。
 * iOS の Safari はキーボードが出ても画面の高さを変えないので、見えている範囲から求める。
 */
export function useKeyboardHeight(elementRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = elementRef.current;
    const viewport = window.visualViewport;
    const update = () => {
      if (viewport === null) return;
      const hidden = window.innerHeight - viewport.offsetTop - viewport.height;
      // 指で拡大しているときも見えている範囲は狭くなるが、キーボードではない。
      const height = viewport.scale > 1 ? 0 : Math.max(0, Math.round(hidden));
      element?.style.setProperty("--keyboard-height", `${height}px`);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, [elementRef]);
}
