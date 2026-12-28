import { measureTangle, toRects, type Rect } from "./compact-layout-geometry";
import type { CompactBox, CompactEdge, Point } from "./compact-layout-types";

type LeafEdge = Pick<CompactEdge, "source" | "target">;

/** 動かすのはこの幅まで。大きく動かすと、並べた形が崩れる。相手が大きな枠の中なら、枠の端まで動かせる。 */
const maxShift = 200;
/** 動かした後も、ほかの箱との間に残す幅。 */
const minimumGap = 40;

/**
 * 箱を少しずつ動かし、つながる相手と縦か横にそろえて、線をまっすぐにする。
 * 枠は中のノードでそろえる。箱が近づきすぎるか、線が新しく交わるときは動かさない。
 */
export function straighten(
  centers: ReadonlyMap<string, Point>,
  boxes: readonly CompactBox[],
  edges: readonly LeafEdge[],
): ReadonlyMap<string, Point> {
  let current = centers;
  let score = toScore(current, boxes, edges);
  for (const box of [...boxes, ...boxes]) {
    const base = current;
    const trials = toShifts(base, box, boxes, edges)
      .map((shift) => moveBox(base, box.id, shift))
      .filter((trial) => isSpaced(trial, box, boxes))
      .map((trial) => ({ centers: trial, score: toScore(trial, boxes, edges) }));
    const best = trials.toSorted((left, right) => left.score - right.score)[0];
    if (best !== undefined && best.score < score - 1e-6) {
      current = best.centers;
      score = best.score;
    }
  }
  return current;
}

function toScore(
  centers: ReadonlyMap<string, Point>,
  boxes: readonly CompactBox[],
  edges: readonly LeafEdge[],
): number {
  const { slanted, tangle } = measureTangle(centers, boxes, edges);
  return slanted * edges.length + tangle * 3;
}

/** 箱の中のノードが、つながる外のノードと縦か横にそろう動かし方。 */
function toShifts(
  centers: ReadonlyMap<string, Point>,
  box: CompactBox,
  boxes: readonly CompactBox[],
  edges: readonly LeafEdge[],
): Point[] {
  const own = new Set((box.leaves ?? [box]).map((leaf) => leaf.id));
  const points = toLeafCenters(centers, boxes);
  const owners = new Map(
    boxes.flatMap((other) => (other.leaves ?? [other]).map((leaf) => [leaf.id, other] as const)),
  );
  return edges.flatMap(({ source, target }) => {
    if (own.has(source) === own.has(target)) return [];
    const from = points.get(own.has(source) ? source : target);
    const partner = own.has(source) ? target : source;
    const to = points.get(partner);
    if (from === undefined || to === undefined) return [];
    const reach = toReach(box, owners.get(partner) ?? box);
    return [
      { x: to.x - from.x, y: 0 },
      { x: 0, y: to.y - from.y },
    ].filter(
      (shift) =>
        Math.abs(shift.x + shift.y) > 0.5 &&
        Math.abs(shift.x) <= reach.x &&
        Math.abs(shift.y) <= reach.y,
    );
  });
}

/** 横と縦に動かせる幅。 */
function toReach(box: CompactBox, partner: CompactBox): Point {
  return {
    x: Math.max(maxShift, box.width / 2, partner.width / 2),
    y: Math.max(maxShift, box.height / 2, partner.height / 2),
  };
}

function toLeafCenters(
  centers: ReadonlyMap<string, Point>,
  boxes: readonly CompactBox[],
): ReadonlyMap<string, Point> {
  return new Map(
    boxes.flatMap((box) => {
      const center = centers.get(box.id) ?? { x: 0, y: 0 };
      const leaves = box.leaves ?? [{ ...box, x: 0, y: 0 }];
      return leaves.map(
        (leaf) =>
          [
            leaf.id,
            {
              x: center.x - box.width / 2 + leaf.x + leaf.width / 2,
              y: center.y - box.height / 2 + leaf.y + leaf.height / 2,
            },
          ] as const,
      );
    }),
  );
}

function moveBox(
  centers: ReadonlyMap<string, Point>,
  id: string,
  shift: Point,
): ReadonlyMap<string, Point> {
  const center = centers.get(id) ?? { x: 0, y: 0 };
  return new Map(centers).set(id, { x: center.x + shift.x, y: center.y + shift.y });
}

function isSpaced(
  centers: ReadonlyMap<string, Point>,
  moved: CompactBox,
  boxes: readonly CompactBox[],
): boolean {
  const rects = toRects(centers, new Map(boxes.map((box) => [box.id, box] as const)));
  const own = rects.get(moved.id);
  return (
    own !== undefined && [...rects].every(([id, rect]) => id === moved.id || isApart(own, rect))
  );
}

function isApart(left: Rect, right: Rect): boolean {
  return (
    left.right + minimumGap <= right.left ||
    right.right + minimumGap <= left.left ||
    left.bottom + minimumGap <= right.top ||
    right.bottom + minimumGap <= left.top
  );
}
