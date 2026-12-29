export type Point = { readonly x: number; readonly y: number };
type Size = { readonly height: number; readonly width: number };

export const minSequenceZoom = 0.2;
export const maxSequenceZoom = 2;
/** 開いたときは、文字が読めるように、これより小さくしない。 */
const minOpeningZoom = 0.7;
/** 画面の下に重なる道具箱の高さ。 */
const toolbarSpace = 72;

export function limitZoom(zoom: number): number {
  return Math.min(maxSequenceZoom, Math.max(minSequenceZoom, zoom));
}

/** 図の全体が入る倍率。小さい図は、原寸より大きくしない。 */
export function toFitZoom(
  stage: Pick<HTMLElement, "clientHeight" | "clientWidth">,
  diagram: Size,
): number {
  return limitZoom(
    Math.min(
      1,
      stage.clientWidth / diagram.width,
      (stage.clientHeight - toolbarSpace) / diagram.height,
    ),
  );
}

/** 開いたときの倍率。幅が入るように縮める。縦は、上から順に読めばよいので合わせない。 */
export function toOpeningZoom(stage: Pick<HTMLElement, "clientWidth">, diagram: Size): number {
  return Math.min(1, Math.max(minOpeningZoom, stage.clientWidth / diagram.width));
}

/** 倍率を変えても、point（画面の座標）の下にあるものが動かないスクロールの位置。省くと見えている所の真ん中。 */
export function toZoomedScroll({
  next,
  point,
  stage,
  zoom,
}: {
  readonly next: number;
  readonly point: Point | undefined;
  readonly stage: HTMLElement;
  readonly zoom: number;
}): { readonly left: number; readonly top: number } {
  const box = stage.getBoundingClientRect();
  const x = point === undefined ? stage.clientWidth / 2 : point.x - box.left;
  const y = point === undefined ? stage.clientHeight / 2 : point.y - box.top;

  return {
    left: ((stage.scrollLeft + x) / zoom) * next - x,
    top: ((stage.scrollTop + y) / zoom) * next - y,
  };
}
