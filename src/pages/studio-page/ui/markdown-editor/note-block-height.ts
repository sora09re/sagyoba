/** 一度出した表と図の、高さ。 */
const heights = new Map<string, number>();
/** 書き換えるたびに増えるので、古いものから忘れる。 */
const maxHeights = 500;

/** 表と図を描き終えたら、高さを覚える。 */
export function rememberBlockHeight(dom: HTMLElement) {
  const { source } = dom.dataset;
  const isDrawn = dom.childElementCount > 0 && dom.querySelector('[data-drawing="true"]') === null;
  const { height } = dom.getBoundingClientRect();
  if (source === undefined || !dom.classList.contains("note-rendered") || !isDrawn) return;
  if (height === 0) return;
  heights.delete(source);
  heights.set(source, height);
  const [oldest] = heights.keys();
  if (heights.size > maxHeights && oldest !== undefined) heights.delete(oldest);
}

/**
 * 高さの分かる表と図の場所を、描き終わるまで空けておく。
 * 画面の外に出ると、戻るときに作り直される。その間だけ高さがなくなると、スクロールの位置が飛ぶ。
 */
export function reserveBlockHeight(dom: HTMLElement, source: string) {
  const height = heights.get(source);
  dom.dataset.source = source;
  if (height === undefined) dom.style.removeProperty("--note-block-height");
  else dom.style.setProperty("--note-block-height", `${height}px`);
}
