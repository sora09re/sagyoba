type ImageSize = { readonly height: number; readonly width: number };

/** 一度出した画像の、もとの大きさ。 */
const sizes = new Map<string, ImageSize>();

/** 画像を出すたびに、もとの大きさを覚える。 */
export function rememberImageSize(dom: HTMLElement) {
  // load は親に伝わらないので、先に受け取る。
  dom.addEventListener(
    "load",
    ({ target }) => {
      const { source } = dom.dataset;
      if (!(target instanceof HTMLImageElement) || source === undefined) return;
      const { naturalHeight: height, naturalWidth: width } = target;
      if (height === 0 || width === 0) return;
      sizes.set(source, { height, width });
      reserveImageSize(dom, source);
    },
    true,
  );
}

/**
 * 大きさの分かる画像の場所を、描く前から空けておく。
 * 画面の外に出た画像は、戻るときに作り直される。その間だけ高さがなくなると、スクロールの位置が飛ぶ。
 */
export function reserveImageSize(dom: HTMLElement, source: string) {
  const size = sizes.get(source);
  dom.dataset.source = source;
  dom.style.width = size === undefined ? "" : `${size.width}px`;
  dom.style.aspectRatio = size === undefined ? "" : `${size.width} / ${size.height}`;
}
