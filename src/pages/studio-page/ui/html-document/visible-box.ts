const corners = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"] as const;

type Radii = readonly [topLeft: number, topRight: number, bottomRight: number, bottomLeft: number];
type Box = {
  readonly bottom: number;
  readonly left: number;
  readonly radii: Radii;
  readonly right: number;
  readonly top: number;
};

/** 要素の見えている所。角の丸みと、はみ出しを隠す親の枠を反映する。見えなければ undefined。 */
export function readVisibleBox(element: Element): Box | undefined {
  if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    return undefined;
  }
  let box = readBox(element);
  const { body } = element.ownerDocument;
  // body と html の overflow は、画面全体のスクロールになる。
  for (
    let parent = element.parentElement;
    parent !== null && parent !== body;
    parent = parent.parentElement
  ) {
    if (getComputedStyle(parent).overflow !== "visible") box = clip(box, readInnerBox(parent));
  }
  return box.left < box.right && box.top < box.bottom ? box : undefined;
}

/** clip-path の path() に書く、1つの図形。origin を 0 として測る。 */
export function toPath(box: Box, origin: { readonly x: number; readonly y: number }): string {
  const { radii } = box;
  const [left, right] = [box.left - origin.x, box.right - origin.x];
  const [top, bottom] = [box.top - origin.y, box.bottom - origin.y];
  const [topLeft, topRight, bottomRight, bottomLeft] = radii;
  const arc = (radius: number, x: number, y: number) =>
    `A${radius} ${radius} 0 0 1 ${left + x} ${top + y}`;
  const width = right - left;
  const height = bottom - top;
  return [
    `M${left + topLeft} ${top}H${right - topRight}`,
    arc(topRight, width, topRight),
    `V${bottom - bottomRight}`,
    arc(bottomRight, width - bottomRight, height),
    `H${left + bottomLeft}`,
    arc(bottomLeft, 0, height - bottomLeft),
    `V${top + topLeft}`,
    arc(topLeft, topLeft, 0),
    "Z",
  ].join("");
}

function readBox(element: Element): Box {
  const { bottom, height, left, right, top, width } = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const readRadius = (corner: (typeof corners)[number]) => {
    const [text] = style[`border${corner}Radius`].split(" ");
    const radius = Number(text.replace(/px|%/u, ""));
    const length = text.endsWith("%") ? (Math.min(width, height) * radius) / 100 : radius;
    return Math.min(length, width / 2, height / 2);
  };
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  return {
    bottom,
    left,
    radii: [
      readRadius(topLeft),
      readRadius(topRight),
      readRadius(bottomRight),
      readRadius(bottomLeft),
    ],
    right,
    top,
  };
}

/** 枠線の内側。はみ出しは、ここで隠れる。 */
function readInnerBox(element: Element): Box {
  const box = readBox(element);
  const { clientHeight, clientLeft, clientTop, clientWidth } = element;
  // SVG の中の要素は、内側の大きさを持たない。
  if (clientWidth === 0) return box;
  const left = box.left + clientLeft;
  const top = box.top + clientTop;
  const shrink = (radius: number) => Math.max(0, radius - clientLeft);
  const [topLeft, topRight, bottomRight, bottomLeft] = box.radii;
  return {
    bottom: top + clientHeight,
    left,
    radii: [shrink(topLeft), shrink(topRight), shrink(bottomRight), shrink(bottomLeft)],
    right: left + clientWidth,
    top,
  };
}

const isNear = (a: number, b: number) => Math.abs(a - b) < 1;

/** 重なる所。角が親の角に当たれば、親の丸みで切る。 */
function clip(box: Box, by: Box): Box {
  const [top, right] = [Math.max(box.top, by.top), Math.min(box.right, by.right)];
  const [bottom, left] = [Math.min(box.bottom, by.bottom), Math.max(box.left, by.left)];
  const touches = [
    isNear(top, by.top) && isNear(left, by.left),
    isNear(top, by.top) && isNear(right, by.right),
    isNear(bottom, by.bottom) && isNear(right, by.right),
    isNear(bottom, by.bottom) && isNear(left, by.left),
  ];
  const join = (index: 0 | 1 | 2 | 3) =>
    touches[index] ? Math.max(box.radii[index], by.radii[index]) : box.radii[index];
  return { bottom, left, radii: [join(0), join(1), join(2), join(3)], right, top };
}
