const singleLineAttribute = "data-image-single-line";

/**
 * 画面で1行に収まっている文字に印を付ける。写すライブラリは箱の幅を px で固定するため、
 * ブラウザの拡大率が 100% でないときなどに文字の幅がわずかに広がると、最後の1文字だけが次の行に落ちる。
 * 写したあとに外す関数を返す。
 */
export function markSingleLineTexts(layer: HTMLElement): () => void {
  const marked = [...layer.querySelectorAll<HTMLElement>("*")].filter(
    (element) => element instanceof HTMLElement && isSingleLineText(element),
  );

  for (const element of marked) element.setAttribute(singleLineAttribute, "");

  return () => {
    for (const element of marked) element.removeAttribute(singleLineAttribute);
  };
}

/** 文字だけが入っていて、その文字が1行で描かれている要素か。 */
function isSingleLineText(element: HTMLElement): boolean {
  const { childNodes } = element;
  if (childNodes.length === 0) return false;
  if ([...childNodes].some((child) => child.nodeType !== Node.TEXT_NODE)) return false;

  const range = document.createRange();
  range.selectNodeContents(element);
  const lineTops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
  return lineTops.size === 1;
}

export function keepSingleLines(cloned: Node): void {
  if (!(cloned instanceof Element)) return;

  for (const element of cloned.querySelectorAll<HTMLElement>(`[${singleLineAttribute}]`)) {
    element.removeAttribute(singleLineAttribute);
    element.style.textWrap = "nowrap";
  }
}
