/** 図の要素の ID が付いている属性。前に書いたものほど優先する。 */
const elementAttributes = [
  ["[data-er-relationship-id]", "data-er-relationship-id"],
  ["[data-message-id]", "data-message-id"],
  ["[data-note-id]", "data-note-id"],
  ["[data-participant-id]", "data-participant-id"],
  ["[data-fragment-id]", "data-fragment-id"],
  ["[data-card-id]", "data-card-id"],
  ["[data-diff-line-id]", "data-diff-line-id"],
  [".react-flow__node[data-id]", "data-id"],
  [".react-flow__edge[data-id]", "data-id"],
  ["[data-group-id]", "data-group-id"],
] as const;

type Point = { readonly x: number; readonly y: number };

/** 要素の ID が付いている属性の名前。 */
export const elementIdAttributes = elementAttributes.map(([, attribute]) => attribute);

/** その DOM を含む、図の要素の ID。 */
export function findElementId(target: Element): string | undefined {
  for (const [selector, attribute] of elementAttributes) {
    const id = target.closest(selector)?.getAttribute(attribute);
    if (typeof id === "string") return id;
  }
  // 線の名前と入力欄は、線とは別の所に描かれる。
  return target.closest<HTMLElement>("[data-edge-label]")?.dataset.edgeLabel;
}

/** その位置にある図の要素の ID。重なっていれば手前のもの。 */
export function findElementIdAt(
  { x, y }: Point,
  isKnown: (id: string) => boolean,
): string | undefined {
  for (const target of document.elementsFromPoint(x, y)) {
    const id = findElementId(target);
    if (id !== undefined && isKnown(id)) return id;
  }
  return undefined;
}

/** その ID が付いた要素のすべて。 */
export function findCandidates(surface: Element, id: string): readonly Element[] {
  const value = CSS.escape(id);
  // カンバンで列の間を動いているカードは、着くまで本物を隠しているので、動いている写しに付いていく。
  const flying = surface.querySelector(`[data-flying-card-id="${value}"]`);
  if (flying !== null) return [flying];
  const selector = elementAttributes
    .map(([base, attribute]) => `${base.replace(`[${attribute}]`, "")}[${attribute}="${value}"]`)
    .join(",");
  return [...surface.querySelectorAll(selector)];
}

/** シーケンス図の参加者は、見出しと縦線の両方に ID が付いている。幅の広い見出しのほうを使う。 */
export function findWidest(candidates: readonly Element[]): Element | undefined {
  if (candidates.length < 2) return candidates.at(0);
  return candidates
    .map((element) => ({ element, width: element.getBoundingClientRect().width }))
    .toSorted((left, right) => right.width - left.width)
    .at(0)?.element;
}

/** 印を付ける位置（画面の座標）。箱は右上の角、線は途中の点。 */
export function toAnchorPoint(element: Element): Point {
  const path = element.querySelector<SVGPathElement>(".react-flow__edge-path");
  const matrix = path?.getScreenCTM() ?? undefined;
  if (path !== null && matrix !== undefined) {
    // 真ん中には線の名前があるので、少し手前にする。
    return path.getPointAtLength(path.getTotalLength() * 0.3).matrixTransform(matrix);
  }
  const { right, top } = element.getBoundingClientRect();
  return { x: right, y: top };
}
