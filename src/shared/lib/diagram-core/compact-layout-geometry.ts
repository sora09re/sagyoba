import type { CompactBox, CompactEdge, Point } from "./compact-layout-types";

/** 並べ方の案を比べるための形の計算。線は箱の中心どうしを結んだ直線とみなす。 */

/** 線の交差の数と、それに線がつないでいない箱の上を通る数を足した数。枠の中のノードどうしの線で、中心どうしを結んで測る。 */
export function measureTangle(
  centers: ReadonlyMap<string, Point>,
  boxes: readonly CompactBox[],
  edges: readonly Pick<CompactEdge, "source" | "target">[],
): { readonly crossings: number; readonly slanted: number; readonly tangle: number } {
  const leaves = toLeafRects(centers, boxes);
  const segments = toSegments(
    new Map(
      [...leaves].map(([id, rect]) => [
        id,
        { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 },
      ]),
    ),
    edges,
  );
  const crossings = countCrossings(segments);
  return {
    crossings,
    slanted: toSlantedRatio(segments),
    tangle: crossings + countPassedBoxes(segments, leaves),
  };
}

export type Rect = {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
};

type Segment = {
  readonly from: Point;
  readonly source: string;
  readonly target: string;
  readonly to: Point;
};

export function toRects(
  centers: ReadonlyMap<string, Point>,
  sizes: ReadonlyMap<string, CompactBox>,
): ReadonlyMap<string, Rect> {
  return new Map(
    [...centers].map(([id, center]) => {
      const size = sizes.get(id) ?? { height: 0, width: 0 };
      return [
        id,
        {
          bottom: center.y + size.height / 2,
          left: center.x - size.width / 2,
          right: center.x + size.width / 2,
          top: center.y - size.height / 2,
        },
      ] as const;
    }),
  );
}

/** 箱を置いた位置での、中のノードの四角。 */
export function toLeafRects(
  centers: ReadonlyMap<string, Point>,
  boxes: readonly CompactBox[],
): ReadonlyMap<string, Rect> {
  return new Map(
    boxes.flatMap((box) => {
      const center = centers.get(box.id) ?? { x: 0, y: 0 };
      const left = center.x - box.width / 2;
      const top = center.y - box.height / 2;
      const leaves = box.leaves ?? [
        { height: box.height, id: box.id, width: box.width, x: 0, y: 0 },
      ];
      return leaves.map(
        (leaf) =>
          [
            leaf.id,
            {
              bottom: top + leaf.y + leaf.height,
              left: left + leaf.x,
              right: left + leaf.x + leaf.width,
              top: top + leaf.y,
            },
          ] as const,
      );
    }),
  );
}

export function toBounds(rects: readonly Rect[]) {
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  return {
    height: Math.max(...rects.map((rect) => rect.bottom)) - top,
    left,
    top,
    width: Math.max(...rects.map((rect) => rect.right)) - left,
  };
}

function toSegments(
  centers: ReadonlyMap<string, Point>,
  edges: readonly Pick<CompactEdge, "source" | "target">[],
): Segment[] {
  return edges.flatMap((edge) => {
    const from = centers.get(edge.source);
    const to = centers.get(edge.target);
    if (from === undefined || to === undefined || edge.source === edge.target) return [];
    return [{ from, source: edge.source, target: edge.target, to }];
  });
}

/** 両端が縦にも横にもそろっていない線の割合。 */
function toSlantedRatio(segments: readonly Segment[]): number {
  const slanted = segments.filter(
    ({ from, to }) => Math.abs(from.x - to.x) > 8 && Math.abs(from.y - to.y) > 8,
  );
  return slanted.length / Math.max(1, segments.length);
}

function countCrossings(segments: readonly Segment[]): number {
  return segments.reduce(
    (sum, segment, index) =>
      sum +
      segments
        .slice(index + 1)
        .filter(
          (other) =>
            !sharesEnd(segment, other) &&
            segmentsIntersect(segment.from, segment.to, other.from, other.to),
        ).length,
    0,
  );
}

function sharesEnd(left: Segment, right: Segment): boolean {
  return [left.source, left.target].some((id) => id === right.source || id === right.target);
}

export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  return cross(c, d, a) * cross(c, d, b) < 0 && cross(a, b, c) * cross(a, b, d) < 0;
}

function cross(p: Point, q: Point, r: Point): number {
  return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
}

/** 線が、つないでいない箱の上を通る数。 */
function countPassedBoxes(segments: readonly Segment[], rects: ReadonlyMap<string, Rect>): number {
  return segments.reduce(
    (sum, segment) =>
      sum +
      [...rects].filter(
        ([id, rect]) =>
          id !== segment.source && id !== segment.target && crossesRect(segment, shrink(rect, 4)),
      ).length,
    0,
  );
}

function shrink(rect: Rect, inset: number): Rect {
  return {
    bottom: rect.bottom - inset,
    left: rect.left + inset,
    right: rect.right - inset,
    top: rect.top + inset,
  };
}

function crossesRect(segment: Segment, rect: Rect): boolean {
  const corners = [
    { x: rect.left, y: rect.top },
    { x: rect.right, y: rect.top },
    { x: rect.right, y: rect.bottom },
    { x: rect.left, y: rect.bottom },
  ];
  return (
    isInside(segment.from, rect) ||
    isInside(segment.to, rect) ||
    corners.some((corner, index) =>
      segmentsIntersect(segment.from, segment.to, corner, corners[(index + 1) % 4] ?? corner),
    )
  );
}

function isInside(point: Point, rect: Rect): boolean {
  return point.x > rect.left && point.x < rect.right && point.y > rect.top && point.y < rect.bottom;
}

export function normalize(
  centers: ReadonlyMap<string, Point>,
  sizes: ReadonlyMap<string, CompactBox>,
): ReadonlyMap<string, Point> {
  const bounds = toBounds([...toRects(centers, sizes).values()]);
  return new Map(
    [...centers].map(
      ([id, center]) => [id, { x: center.x - bounds.left, y: center.y - bounds.top }] as const,
    ),
  );
}

/** 箱どうしが重なるか。 */
export function hasOverlap(
  centers: ReadonlyMap<string, Point>,
  boxes: readonly Pick<CompactBox, "height" | "id" | "width">[],
): boolean {
  const rects = boxes.map((box) => {
    const center = centers.get(box.id) ?? { x: 0, y: 0 };
    return {
      bottom: center.y + box.height / 2,
      left: center.x - box.width / 2,
      right: center.x + box.width / 2,
      top: center.y - box.height / 2,
    };
  });
  return rects.some((rect, index) =>
    rects
      .slice(index + 1)
      .some(
        (other) =>
          rect.left < other.right &&
          other.left < rect.right &&
          rect.top < other.bottom &&
          other.top < rect.bottom,
      ),
  );
}

/**
 * 辺に沿って、そろえたい位置の順に重ならないよう詰める。詰めた後、そろえたい位置の平均に中心を合わせる。
 * 返す位置は items と同じ順。
 */
export function packAlong(
  items: readonly { readonly desired: number; readonly size: number }[],
  separation: number,
): number[] {
  const order = items
    .map((item, index) => ({ ...item, index }))
    .toSorted((left, right) => left.desired - right.desired);
  const positions: number[] = [];
  for (const [rank, item] of order.entries()) {
    const previous = order[rank - 1];
    const minimum =
      previous === undefined
        ? -Infinity
        : (positions[rank - 1] ?? 0) + previous.size / 2 + separation + item.size / 2;
    positions.push(Math.max(item.desired, minimum));
  }
  const shift =
    order.reduce((sum, item) => sum + item.desired, 0) / Math.max(1, order.length) -
    positions.reduce((sum, value) => sum + value, 0) / Math.max(1, positions.length);
  const result = Array.from({ length: items.length }, () => 0);
  for (const [rank, item] of order.entries()) result[item.index] = (positions[rank] ?? 0) + shift;
  return result;
}
