import type { StateBounds } from "../../../../entities/flowchart";
import { toLineCount } from "../common/line-count";

/** 遷移の線の道筋（SVG の path）とラベルの位置を作る、形の計算。 */

export type Point = { readonly x: number; readonly y: number };
export type Side = "bottom" | "left" | "right" | "top";

export type TransitionRoute = {
  readonly label: Point;
  readonly path: string;
};

const cornerRadius = 10;
const selfLoopReach = 30;
/** ラベルの1行の高さと、2行目から先の1行ごとに足す高さ（キャンバスの .state-transition-label）。 */
const labelHeight = 24;
const labelLineHeight = 19;

/** 辺に垂直に出て、辺に垂直に入る曲線。 */
export function toCurve(start: Point, fromSide: Side, end: Point, toSide: Side): TransitionRoute {
  const reach = Math.max(24, distance(start, end) / 2);
  const c1 = offset(start, fromSide, reach);
  const c2 = offset(end, toSide, reach);
  return {
    label: cubicPoint(start, c1, c2, end, 0.5),
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
  };
}

/** 外側を回り込む、角の丸い道筋。ラベルは、外側を通るところの真ん中に置く。 */
export function toDetour(
  start: Point,
  end: Point,
  fromSide: Side,
  toSide: Side,
  lanes: { readonly from: number; readonly to: number },
): TransitionRoute {
  const corners = toDetourCorners(start, end, fromSide, toSide, lanes);
  const [, first = start, second = end] = corners;
  return {
    label: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    path: roundedPath(corners),
  };
}

/** 回り込む道筋の曲がり角。出る辺と入る辺が同じなら角は2つ、隣り合う辺なら3つになる。 */
export function toDetourCorners(
  start: Point,
  end: Point,
  fromSide: Side,
  toSide: Side,
  lanes: { readonly from: number; readonly to: number },
): readonly Point[] {
  const startsAcross = fromSide === "left" || fromSide === "right";
  if (fromSide === toSide) {
    return startsAcross
      ? [start, { x: lanes.from, y: start.y }, { x: lanes.from, y: end.y }, end]
      : [start, { x: start.x, y: lanes.from }, { x: end.x, y: lanes.from }, end];
  }
  return startsAcross
    ? [
        start,
        { x: lanes.from, y: start.y },
        { x: lanes.from, y: lanes.to },
        { x: end.x, y: lanes.to },
        end,
      ]
    : [
        start,
        { x: start.x, y: lanes.from },
        { x: lanes.to, y: lanes.from },
        { x: lanes.to, y: end.y },
        end,
      ];
}

const sideVectors = {
  bottom: { normal: { x: 0, y: 1 }, tangent: { x: 1, y: 0 } },
  left: { normal: { x: -1, y: 0 }, tangent: { x: 0, y: 1 } },
  right: { normal: { x: 1, y: 0 }, tangent: { x: 0, y: 1 } },
  top: { normal: { x: 0, y: -1 }, tangent: { x: 1, y: 0 } },
} as const satisfies Record<Side, { readonly normal: Point; readonly tangent: Point }>;

/** 状態の辺から出て、同じ辺へ戻る小さな輪。複合状態では枠の角の近くに描く。 */
export function toSelfLoop(
  bounds: StateBounds | undefined,
  text: string,
  side: Side,
): TransitionRoute {
  if (bounds === undefined) return { label: { x: 0, y: 0 }, path: "" };
  const { normal, tangent } = sideVectors[side];
  const anchor = toSelfLoopAnchor(bounds, side);
  const along = side === "left" || side === "right" ? bounds.height : bounds.width;
  const spread = Math.min(12, along / 4);
  const at = (outward: number, sideways: number) => ({
    x: anchor.x + normal.x * outward + tangent.x * sideways,
    y: anchor.y + normal.y * outward + tangent.y * sideways,
  });
  const start = at(0, -spread);
  const c1 = at(selfLoopReach, -spread * 2.4);
  const c2 = at(selfLoopReach, spread * 2.4);
  const end = at(0, spread);
  const labelExtent =
    side === "left" || side === "right" ? toLabelWidth(text) : toLabelHeight(text);
  return {
    label: at(selfLoopReach * 0.75 + 6 + labelExtent / 2, 0),
    path: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
  };
}

function toSelfLoopAnchor(bounds: StateBounds, side: Side): Point {
  // 大きな枠（複合状態）では、名前のラベルを避けて右上の角の近くに置く。
  const isLarge = bounds.height > 120;
  const y = isLarge ? bounds.y + 48 : bounds.y + bounds.height / 2;
  const x = isLarge ? bounds.x + bounds.width - 48 : bounds.x + bounds.width / 2;
  if (side === "left") return { x: bounds.x, y };
  if (side === "right") return { x: bounds.x + bounds.width, y };
  if (side === "top") return { x, y: bounds.y };
  return { x, y: bounds.y + bounds.height };
}

/** 複合状態とその中の状態をつなぐ線。外側の枠の左の辺から、中の状態の左の辺へ横に引く。 */
export function toNestedRoute(from: StateBounds, to: StateBounds): TransitionRoute {
  const outerIsFrom = contains(from, to);
  const inner = outerIsFrom ? to : from;
  const outer = outerIsFrom ? from : to;
  const y = inner.y + inner.height / 2;
  const framePoint = { x: outer.x, y };
  const innerPoint = { x: inner.x, y };
  return outerIsFrom
    ? toCurve(framePoint, "right", innerPoint, "left")
    : toCurve(innerPoint, "left", framePoint, "right");
}

function roundedPath(points: readonly Point[]): string {
  const [first, ...rest] = points;
  if (first === undefined) return "";
  const commands = [`M ${first.x} ${first.y}`];
  rest.forEach((point, index) => {
    const next = rest[index + 1];
    const previous = points[index] ?? first;
    if (next === undefined) {
      commands.push(`L ${point.x} ${point.y}`);
      return;
    }
    const radius = Math.min(cornerRadius, distance(previous, point) / 2, distance(point, next) / 2);
    const before = towards(point, previous, radius);
    const after = towards(point, next, radius);
    commands.push(`L ${before.x} ${before.y}`, `Q ${point.x} ${point.y} ${after.x} ${after.y}`);
  });
  return commands.join(" ");
}

/** ラベルの箱。x と y は中心。 */
type LabelBox = Point & { readonly height: number; readonly width: number };

/** ラベルが重なるときは、後のラベルを下へずらす。 */
export function separateLabels(
  routes: ReadonlyMap<string, TransitionRoute>,
  transitions: readonly { readonly id: string; readonly text: string }[],
): ReadonlyMap<string, TransitionRoute> {
  const placed: LabelBox[] = [];
  const separated = new Map<string, TransitionRoute>();
  for (const transition of transitions) {
    const route = routes.get(transition.id);
    if (route === undefined) continue;
    const height = toLabelHeight(transition.text);
    const width = toLabelWidth(transition.text);
    let box = { ...route.label, height, width };
    for (let attempt = 0; attempt < 6 && transition.text !== ""; attempt += 1) {
      const overlapped = findOverlapped(placed, box);
      if (overlapped === undefined) break;
      box = { height, width, x: box.x, y: box.y + (overlapped.height + height) / 2 + 2 };
    }
    if (transition.text !== "") placed.push(box);
    separated.set(transition.id, { ...route, label: { x: box.x, y: box.y } });
  }
  return separated;
}

function findOverlapped(placed: readonly LabelBox[], label: LabelBox): LabelBox | undefined {
  return placed.find(
    (other) =>
      Math.abs(other.x - label.x) < (other.width + label.width) / 2 &&
      Math.abs(other.y - label.y) < (other.height + label.height) / 2,
  );
}

/** ラベルの幅を、いちばん長い行でおおまかに見積もる（12px の文字。全角は半角の倍）。 */
export function toLabelWidth(text: string): number {
  return Math.max(
    ...text.split("\n").map((line) => {
      let width = 14;
      for (const character of line) width += (character.codePointAt(0) ?? 0) > 0xff ? 12 : 7;
      return width;
    }),
  );
}

export function toLabelHeight(text: string): number {
  return labelHeight + (toLineCount(text) - 1) * labelLineHeight;
}

export function spreadOnSide(bounds: StateBounds, side: Side, ratio: number): Point {
  // 角に寄りすぎないよう、辺の中央 70% の範囲に並べる。
  const along = 0.15 + ratio * 0.7;
  if (side === "top") return { x: bounds.x + bounds.width * along, y: bounds.y };
  if (side === "bottom") return { x: bounds.x + bounds.width * along, y: bounds.y + bounds.height };
  if (side === "left") return { x: bounds.x, y: bounds.y + bounds.height * along };
  return { x: bounds.x + bounds.width, y: bounds.y + bounds.height * along };
}

export function sidePoint(bounds: StateBounds, side: Side): Point {
  return spreadOnSide(bounds, side, 0.5);
}

function offset(point: Point, side: Side, reach: number): Point {
  if (side === "top") return { x: point.x, y: point.y - reach };
  if (side === "bottom") return { x: point.x, y: point.y + reach };
  if (side === "left") return { x: point.x - reach, y: point.y };
  return { x: point.x + reach, y: point.y };
}

function cubicPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const at = (a: number, b: number, c: number, d: number) =>
    u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: at(p0.x, p1.x, p2.x, p3.x), y: at(p0.y, p1.y, p2.y, p3.y) };
}

function towards(from: Point, to: Point, length: number): Point {
  const total = distance(from, to);
  if (total === 0) return from;
  return {
    x: from.x + ((to.x - from.x) * length) / total,
    y: from.y + ((to.y - from.y) * length) / total,
  };
}

function distance(left: Point, right: Point): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}

export function contains(outer: StateBounds, inner: StateBounds): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

export function isInside(bounds: StateBounds, point: Point): boolean {
  return (
    point.x > bounds.x &&
    point.x < bounds.x + bounds.width &&
    point.y > bounds.y &&
    point.y < bounds.y + bounds.height
  );
}
