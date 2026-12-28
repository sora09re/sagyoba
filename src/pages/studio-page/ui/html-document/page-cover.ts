import { readVisibleBox, toPath } from "./visible-box";

const mediaSelector = "img, image, video";

/**
 * 画像と動画の所だけ穴をあけた覆いを、ページに重ねて反転する。
 * 全体を反転してから画像だけ戻すと、鮮やかな色が元に戻らない。
 * 画像がなければ何もせず、undefined を返す。
 */
export function coverAroundMedia(page: Document): (() => void) | undefined {
  const media = [...page.querySelectorAll(mediaSelector)];
  if (media.length === 0) return undefined;
  const root = page.documentElement;
  const cover = page.createElement("div");
  cover.style.cssText = `all: initial; position: absolute; top: 0; left: 0; z-index: 2147483647;
    pointer-events: none; -webkit-backdrop-filter: invert(0.9) hue-rotate(180deg);
    backdrop-filter: invert(0.9) hue-rotate(180deg);`;
  const fit = () => {
    // 覆いの分までページの大きさに数えないように、外してから測る。
    cover.remove();
    const { scrollHeight, scrollWidth } = root;
    root.append(cover);
    cover.style.width = `${scrollWidth}px`;
    cover.style.height = `${scrollHeight}px`;
    const { x, y } = cover.getBoundingClientRect();
    const holes = media.map((element) => {
      const box = readVisibleBox(element);
      return box === undefined ? "" : toPath(box, { x, y });
    });
    cover.style.clipPath = `path(evenodd, "M0 0H${scrollWidth}V${scrollHeight}H0Z${holes.join("")}")`;
  };
  // 覆いは、ページのスクロールバーには重ならない。
  const { scrollbarColor } = root.style;
  root.style.scrollbarColor = "#6b6b6b #1a1a1a";
  fit();
  const stopFitting = keepFitting(page, media, fit);
  return () => {
    stopFitting();
    cover.remove();
    root.style.scrollbarColor = scrollbarColor;
  };
}

/** ページの JavaScript は動かないので、大きさの変化と、読む人の操作だけを見ればよい。 */
function keepFitting(page: Document, media: readonly Element[], fit: () => void): () => void {
  const observer = new ResizeObserver(fit);
  for (const element of [page.documentElement, page.body, ...media]) observer.observe(element);
  const stop = new AbortController();
  for (const type of ["animationend", "input", "scroll", "toggle", "transitionend"]) {
    page.addEventListener(
      type,
      ({ target }) => {
        // ページ全体のスクロールでは、覆いも一緒に動く。
        if (type !== "scroll" || target !== page) fit();
      },
      { capture: true, signal: stop.signal },
    );
  }
  page.defaultView?.addEventListener("resize", fit, { signal: stop.signal });
  return () => {
    observer.disconnect();
    stop.abort();
  };
}
