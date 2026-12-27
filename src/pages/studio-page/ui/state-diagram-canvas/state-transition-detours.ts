import type { StateBounds } from "../../../../entities/state-diagram";
import { toLaneBase, toObstacles } from "./state-transition-lanes";
import { sidePoint, toDetourCorners, type Point, type Side } from "./state-transition-paths";
import type { TransitionRouteInput, TransitionRoutesInput } from "./state-transition-routes";

type DetourSides = { readonly fromSide: Side; readonly toSide: Side };

/** 回り込む線が出る辺と入る辺の組。角を1つ増やす組（隣り合う辺）は、ほかに道がないときに使う。 */
const sameSides: readonly DetourSides[] = (["right", "bottom", "left", "top"] as const).map(
  (side) => ({ fromSide: side, toSide: side }),
);
const adjacentSides: readonly DetourSides[] = (["left", "right"] as const).flatMap((across) =>
  (["bottom", "top"] as const).flatMap((along) => [
    { fromSide: across, toSide: along },
    { fromSide: along, toSide: across },
  ]),
);

/** ほかの状態をいちばん通らず、その中で短く回り込める辺の組を選ぶ。同じくらいなら preferred の辺にする。 */
export function toDetourSides(
  input: TransitionRoutesInput,
  transition: TransitionRouteInput,
  from: StateBounds,
  to: StateBounds,
  preferred: Side,
): DetourSides {
  const obstacles = [from, to, ...toObstacles(input, transition, false)];
  const toCost = ({ fromSide, toSide }: DetourSides): number => {
    const start = sidePoint(from, fromSide);
    const end = sidePoint(to, toSide);
    const corners = toDetourCorners(start, end, fromSide, toSide, {
      from: toLaneBase(input, transition, fromSide, start, end),
      to: toLaneBase(input, transition, toSide, start, end),
    });
    const isPreferred = fromSide === preferred && toSide === preferred;
    const bias = (isPreferred ? 0 : 60) + (fromSide === toSide ? 0 : 60);
    return countHits(corners, obstacles) * 10_000 + toLength(corners) + bias;
  };
  const [first, ...rest] = [...sameSides, ...adjacentSides].map((sides) => ({
    cost: toCost(sides),
    sides,
  }));
  if (first === undefined) return { fromSide: preferred, toSide: preferred };
  return rest.reduce((best, next) => (next.cost < best.cost ? next : best), first).sides;
}

/** 縦と横の線分でできた道筋が、通り抜けるものの数。 */
function countHits(corners: readonly Point[], obstacles: readonly StateBounds[]): number {
  return corners.slice(1).reduce((count, corner, index) => {
    const previous = corners[index] ?? corner;
    const left = Math.min(previous.x, corner.x);
    const right = Math.max(previous.x, corner.x);
    const top = Math.min(previous.y, corner.y);
    const bottom = Math.max(previous.y, corner.y);
    return (
      count +
      obstacles.filter(
        (bounds) =>
          left < bounds.x + bounds.width &&
          right > bounds.x &&
          top < bounds.y + bounds.height &&
          bottom > bounds.y,
      ).length
    );
  }, 0);
}

function toLength(corners: readonly Point[]): number {
  return corners.slice(1).reduce((sum, corner, index) => {
    const previous = corners[index] ?? corner;
    return sum + Math.abs(corner.x - previous.x) + Math.abs(corner.y - previous.y);
  }, 0);
}
