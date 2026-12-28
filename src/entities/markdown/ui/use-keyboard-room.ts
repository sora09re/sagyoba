import { useEffect, type RefObject } from "react";

/**
 * 書いているあいだ、ノートをキーボードの上に収め、画面がずれないようにする。
 * iOS の Safari はキーボードを出しても画面の高さを変えず、画面ごと上へずらす。
 * ずれた分を追いかけて帯を動かすと、スクロールのたびに位置が合わなくなるので、ずれる余地をなくす。
 */
export function useKeyboardRoom(elementRef: RefObject<HTMLElement | null>, isWriting: boolean) {
  useEffect(() => {
    const element = elementRef.current;
    const viewport = window.visualViewport;
    if (!isWriting || element === null || viewport === null) return () => {};
    const update = () => {
      // 指で拡大しているときも見えている範囲は狭くなるが、キーボードではない。
      if (viewport.scale > 1) return;
      const covered = Math.max(0, Math.round(window.innerHeight - viewport.height));
      element.style.setProperty("--keyboard-room", `${covered}px`);
      if (viewport.offsetTop > 0 || window.scrollY > 0) window.scrollTo(0, 0);
    };
    const keepPage = (event: TouchEvent) => {
      const isPinch = event.touches.length > 1 || viewport.scale > 1;
      if (!isPinch && event.cancelable && !isInScroller(event.target)) event.preventDefault();
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    window.addEventListener("scroll", update);
    document.addEventListener("touchmove", keepPage, { passive: false });
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      document.removeEventListener("touchmove", keepPage);
      element.style.removeProperty("--keyboard-room");
    };
  }, [elementRef, isWriting]);
}

/** 指の動きで、画面ではなく中身がスクロールする所か。 */
function isInScroller(target: EventTarget | null): boolean {
  for (
    let at = target instanceof Element ? target : undefined;
    at;
    at = at.parentElement ?? undefined
  ) {
    const { overflowX, overflowY } = getComputedStyle(at);
    const canScrollY = at.scrollHeight > at.clientHeight && /auto|scroll/u.test(overflowY);
    const canScrollX = at.scrollWidth > at.clientWidth && /auto|scroll/u.test(overflowX);
    if (canScrollX || canScrollY) return true;
  }
  return false;
}
