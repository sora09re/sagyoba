import { useEffect, type RefObject } from "react";
import { defaultCardWidth } from "./card-width";
import { toAnchorPoint } from "./comment-anchor";
import { createElementFinder, type ElementFinder } from "./element-finder";

export type PlaceInSurface = { readonly x: number; readonly y: number };

const edgeGap = 8;
/** 左右の端には、パネルの取っ手がある。 */
const handleGap = 30;
const movedCardGap = edgeGap;
const stackGap = 26;
/** 箱の辺にある、線をつなぐ点を隠さない。 */
const belowGap = 14;

/**
 * data-anchor を付けた印と吹き出しを、その ID の要素に付いて動かす。
 * ドラッグ・拡大・整列のどれで動いても追えるよう、出ているあいだだけ毎フレーム位置を読む。
 * 要素を探すのは重いので、図の中身が変わったときだけにする。
 */
export function useFollowElements(
  surfaceRef: RefObject<HTMLElement | null>,
  isActive: boolean,
): void {
  useEffect(() => {
    const surface = surfaceRef.current;
    return surface !== null && isActive ? followElements(surface) : undefined;
  }, [isActive, surfaceRef]);
}

/** 返した関数で止める。 */
function followElements(surface: HTMLElement): () => void {
  const finder = createElementFinder(surface);
  let frame = 0;
  const follow = () => {
    const frameBox = surface.getBoundingClientRect();
    const anchored = surface.querySelectorAll<HTMLElement>("[data-anchor], [data-place-x]");
    // 位置をすべて読んでから書き、読み書きのたびに配置を計算し直さないようにする。
    const places = [...anchored].map((item) => {
      const isMoved = item.dataset.placeX !== undefined;
      const style = isMoved
        ? toMovedCardPlace(frameBox, item)
        : toPlace(surface, finder, frameBox, item);
      return [item, style] as const;
    });
    for (const [item, style] of places) Object.assign(item.style, style);
    frame = requestAnimationFrame(follow);
  };
  follow();
  return () => {
    cancelAnimationFrame(frame);
    finder.stop();
  };
}

function toPlace(
  surface: HTMLElement,
  finder: ElementFinder,
  frameBox: DOMRect,
  item: HTMLElement,
) {
  const element = finder.findById(item.dataset.anchor ?? "");
  if (element === undefined) {
    return item.dataset.follow === "card" ? { opacity: "1" } : { visibility: "hidden" };
  }
  if (item.dataset.follow === "outline") return toOutlinePlace(frameBox, element);
  if (item.dataset.follow === "button") return toButtonPlace(surface, frameBox, item, element);
  if (item.dataset.follow === "card") return toElementCardPlace(surface, frameBox, item, element);
  const { x, y } = toAnchorPoint(element);
  const stack = Number(item.dataset.stack ?? 0) * stackGap;
  return toPinPlace(frameBox, { x: x - frameBox.x + stack, y: y - frameBox.y });
}

function toMovedCardPlace(frameBox: DOMRect, card: HTMLElement) {
  const wanted = { x: Number(card.dataset.placeX), y: Number(card.dataset.placeY) };
  const { x, y } = limitCardPlace(wanted, card, frameBox);
  return { opacity: "1", translate: `${x}px ${y}px` };
}

export function readCardPlace(card: HTMLElement, surface: Element): PlaceInSurface {
  const cardBox = card.getBoundingClientRect();
  const box = surface.getBoundingClientRect();
  return { x: cardBox.x - box.x, y: cardBox.y - box.y };
}

export function limitCardPlace(
  { x, y }: PlaceInSurface,
  card: HTMLElement,
  { height, width }: DOMRect,
): PlaceInSurface {
  return {
    x: limit(x, card.offsetWidth, width, movedCardGap),
    y: limit(y, card.offsetHeight, height, movedCardGap),
  };
}

function toElementCardPlace(
  surface: HTMLElement,
  frameBox: DOMRect,
  card: HTMLElement,
  element: Element,
) {
  if (element.matches(".diff-row, .table-row")) return toUnderRowPlace(frameBox, card, element);
  const { x, y } = toAnchorPoint(element);
  const left = toLeftEdge(element, x) - frameBox.x;
  return toCardPlace(surface, frameBox, card, { left, x: x - frameBox.x, y: y - frameBox.y });
}

function toOutlinePlace(frameBox: DOMRect, element: Element) {
  const box = element.getBoundingClientRect();
  return {
    height: `${box.height + edgeGap}px`,
    translate: `${box.x - frameBox.x - edgeGap / 2}px ${box.y - frameBox.y - edgeGap / 2}px`,
    visibility: "visible",
    width: `${box.width + edgeGap}px`,
  };
}

/** ボタンは箱のすぐ下に出す。線では、名前やその入力欄に重ならない所に出す。 */
function toButtonPlace(
  surface: HTMLElement,
  frameBox: DOMRect,
  item: HTMLElement,
  element: Element,
) {
  const { box, isBeside } = toButtonBase(surface, element, item.dataset.anchor ?? "");
  const hasMeasuredSize = item.offsetWidth > 0;
  const usual = isBeside ? toBeside(frameBox, item, box) : toBelow(frameBox, item, box);
  return {
    translate: toOpenSide(frameBox, item, element) ?? usual,
    visibility: hasMeasuredSize && isOverlapping(box, frameBox) ? "visible" : "hidden",
  };
}

/** ボタンが避ける所と、その横に出すか。 */
function toButtonBase(surface: HTMLElement, element: Element, id: string) {
  // シーケンス図では、選んだもののそばに操作の列が出る。
  const toolbar = surface.querySelector(".sequence-selection-toolbar");
  if (toolbar !== null) return { box: toolbar.getBoundingClientRect(), isBeside: true };
  const path = element.querySelector(".react-flow__edge-path")?.getBoundingClientRect();
  if (path === undefined) return { box: element.getBoundingClientRect(), isBeside: false };
  return { box: toLineBox(surface, element, id), isBeside: path.height > path.width };
}

function isOverlapping(left: DOMRect, right: DOMRect): boolean {
  return (
    left.right >= right.left &&
    left.left <= right.right &&
    left.bottom >= right.top &&
    left.top <= right.bottom
  );
}

/** 線の名前か、その入力欄のある所。曲げるつまみが出ていれば、それも含める。名前のない線では、途中の点。 */
function toLineBox(surface: HTMLElement, element: Element, id: string): DOMRect {
  const label = surface.querySelector(`[data-edge-label="${CSS.escape(id)}"]`);
  const box = label?.getBoundingClientRect();
  if (box !== undefined && box.width > 0) {
    const handle = surface.querySelector(`[data-edge-bend="${CSS.escape(id)}"]`);
    return handle === null ? box : toUnion(box, handle.getBoundingClientRect());
  }
  const point = toAnchorPoint(element);
  return new DOMRect(point.x, point.y);
}

function toUnion(left: DOMRect, right: DOMRect): DOMRect {
  const x = Math.min(left.x, right.x);
  const y = Math.min(left.y, right.y);
  return new DOMRect(
    x,
    y,
    Math.max(left.right, right.right) - x,
    Math.max(left.bottom, right.bottom) - y,
  );
}

/** すぐ下。入らなければ上。 */
function toBelow(frameBox: DOMRect, item: HTMLElement, box: DOMRect): string {
  const below = box.bottom - frameBox.y + belowGap;
  const above = box.top - frameBox.y - item.offsetHeight - belowGap;
  const top = below + item.offsetHeight + edgeGap <= frameBox.height ? below : above;
  const left = box.left + (box.width - item.offsetWidth) / 2 - frameBox.x;
  return `${limit(left, item.offsetWidth, frameBox.width, handleGap)}px ${Math.max(edgeGap, top)}px`;
}

/** 縦向きの線では、下に続く箱を隠さないよう、すぐ右。入らなければ左。 */
function toBeside(frameBox: DOMRect, item: HTMLElement, box: DOMRect): string {
  const right = box.right - frameBox.x + edgeGap;
  const left = box.left - frameBox.x - item.offsetWidth - edgeGap;
  const wanted = right + item.offsetWidth + handleGap <= frameBox.width ? right : left;
  const top = box.top + (box.height - item.offsetHeight) / 2 - frameBox.y;
  return `${limit(wanted, item.offsetWidth, frameBox.width, handleGap)}px ${limit(top, item.offsetHeight, frameBox.height, edgeGap)}px`;
}

/** マインドマップの末端のトピックでは、すぐ下に続く隣を隠さないよう、枝の伸びていない側。入らなければ undefined。 */
function toOpenSide(frameBox: DOMRect, item: HTMLElement, element: Element): string | undefined {
  const topic = element.querySelector<HTMLElement>("[data-open-side]");
  if (topic === null) return undefined;
  const box = topic.getBoundingClientRect();
  const left =
    topic.dataset.openSide === "right"
      ? box.right - frameBox.x + belowGap
      : box.left - frameBox.x - item.offsetWidth - belowGap;
  const top = box.top + (box.height - item.offsetHeight) / 2 - frameBox.y;
  const isFitting =
    left === limit(left, item.offsetWidth, frameBox.width, handleGap) &&
    top === limit(top, item.offsetHeight, frameBox.height, edgeGap);
  return isFitting ? `${left}px ${top}px` : undefined;
}

/** 印は、左下の角が要素を指す。 */
function toPinPlace(frameBox: DOMRect, { x, y }: { readonly x: number; readonly y: number }) {
  const isInside = x >= 0 && y >= 0 && x <= frameBox.width && y <= frameBox.height;
  return {
    translate: `${x - edgeGap}px calc(${y + edgeGap}px - 100%)`,
    visibility: isInside ? "visible" : "hidden",
  };
}

/**
 * 吹き出しは印の右に出し、入らなければ左に出す。いつも全体が見える所に収める。
 * 左は、箱を隠さないよう箱の左の外を選び、そこにも入らなければ印のすぐ左にする。
 * 開いたまま元に戻すなどを押せるよう、下の操作バーには重ねない。
 */
function toCardPlace(
  surface: HTMLElement,
  frameBox: DOMRect,
  card: HTMLElement,
  { left, x, y }: { readonly left: number; readonly x: number; readonly y: number },
) {
  const right = x + 32;
  const leftEdge = left - defaultCardWidth - 16 < handleGap ? x : left;
  const isRight = isRightAtDefaultWidth(frameBox, right, x);
  const wanted = isRight ? right : leftEdge - card.offsetWidth - 16;
  const cardX = limit(wanted, card.offsetWidth, frameBox.width, handleGap);
  const space = toSpaceAboveToolbar(surface, frameBox, cardX + card.offsetWidth);
  return {
    opacity: "1",
    translate: `${cardX}px ${limit(y - 24, card.offsetHeight, space, edgeGap)}px`,
  };
}

/** 吹き出しを置ける高さ。操作バーは右下にあるので、吹き出しの右端が届くときだけ、その上までにする。 */
function toSpaceAboveToolbar(surface: HTMLElement, frameBox: DOMRect, cardRight: number): number {
  const toolbar = surface.querySelector(".canvas-toolbar");
  const box = toolbar?.getBoundingClientRect();
  const isReached = box !== undefined && box.height > 0 && cardRight > box.left - frameBox.x;
  return isReached ? box.top - frameBox.y : frameBox.height;
}

function isRightAtDefaultWidth({ width }: DOMRect, right: number, x: number): boolean {
  return right + defaultCardWidth + edgeGap <= width || x - defaultCardWidth - 16 < 0;
}

/** 差分と表の行では、読んでいる行を隠さないよう、行のすぐ下に出す。入らなければ上。 */
function toUnderRowPlace(frameBox: DOMRect, card: HTMLElement, row: Element) {
  const box = row.getBoundingClientRect();
  const below = box.bottom - frameBox.y + edgeGap;
  const above = box.top - frameBox.y - card.offsetHeight - edgeGap;
  const isBelow = below + card.offsetHeight + edgeGap <= frameBox.height || above < edgeGap;
  const left = (row.querySelector(".diff-row-text") ?? row).getBoundingClientRect().left;
  return {
    opacity: "1",
    translate: `${limit(left - frameBox.x, card.offsetWidth, frameBox.width, handleGap)}px ${limit(isBelow ? below : above, card.offsetHeight, frameBox.height, edgeGap)}px`,
  };
}

/** 箱の左端。線は細長く広がるので、印を付けた点を使う。 */
function toLeftEdge(element: Element, pointX: number): number {
  return element.querySelector(".react-flow__edge-path") === null
    ? element.getBoundingClientRect().left
    : pointX;
}

/** 端から gap だけ内側に収める。 */
function limit(value: number, size: number, space: number, gap: number): number {
  return Math.max(gap, Math.min(value, space - size - gap));
}
