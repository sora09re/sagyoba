import type { CompactBox, CompactDirection, CompactEdge, Point } from "./compact-layout-types";
import { toLeafRects } from "./compact-layout-geometry";

/** 折り返す段の数の上限。 */
const maxBands = 4;

/**
 * 同じ層の箱を、つながる先のノード（枠の中のノードも含む）の位置の平均の順に並べ直す。
 * dagre は枠を1つの箱として見るため、枠の中のどのノードにつながるかを知らず、線が交わりやすい。
 */
export function reorderByLeaves(
  centers: ReadonlyMap<string, Point>,
  boxes: readonly CompactBox[],
  leafEdges: readonly Pick<CompactEdge, "source" | "target">[],
  direction: CompactDirection,
  gap: number,
): ReadonlyMap<string, Point> {
  const horizontal = direction === "LR" || direction === "RL";
  const sizes = new Map(boxes.map((box) => [box.id, box] as const));
  const leaves = toLeafRects(centers, boxes);
  const owners = new Map(
    boxes.flatMap((box) => (box.leaves ?? [box]).map((leaf) => [leaf.id, box.id] as const)),
  );
  const across = (point: Point) => (horizontal ? point.y : point.x);
  const barycenter = (id: string) => {
    const values = leafEdges.flatMap((edge) => {
      const [own, other] =
        owners.get(edge.source) === id ? [edge.source, edge.target] : [edge.target, edge.source];
      const rect = leaves.get(other);
      if (owners.get(own) !== id || owners.get(other) === id || rect === undefined) return [];
      return [across({ x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 })];
    });
    return values.length === 0
      ? across(centers.get(id) ?? { x: 0, y: 0 })
      : values.reduce((sum, value) => sum + value, 0) / values.length;
  };
  const result = new Map(centers);
  for (const rank of toRanks(centers, sizes, horizontal)) {
    for (const [id, center] of packRank(rank.ids, centers, sizes, horizontal, gap, barycenter))
      result.set(id, center);
  }
  return result;
}

/** 層の箱を、与えた順の値の小さい順に、間を gap だけ空けて詰める。層の中心は元の位置に合わせる。 */
function packRank(
  ids: readonly string[],
  centers: ReadonlyMap<string, Point>,
  sizes: ReadonlyMap<string, CompactBox>,
  horizontal: boolean,
  gap: number,
  order: (id: string) => number,
): [string, Point][] {
  const crossSize = (id: string) => {
    const size = sizes.get(id);
    return (horizontal ? size?.height : size?.width) ?? 0;
  };
  const sorted = ids.map((id) => ({ id, key: order(id) })).toSorted((a, b) => a.key - b.key);
  const original = toCrossExtent(ids, centers, sizes, horizontal);
  const total = sorted.reduce((sum, item) => sum + crossSize(item.id), 0) + gap * (ids.length - 1);
  let position = (original.min + original.max) / 2 - total / 2;
  return sorted.map(({ id }) => {
    const center = centers.get(id) ?? { x: 0, y: 0 };
    const value = position + crossSize(id) / 2;
    position += crossSize(id) + gap;
    return [id, horizontal ? { x: center.x, y: value } : { x: value, y: center.y }];
  });
}

/**
 * 層（dagre の rank）を 2〜maxBands 段に折り返した案。段ごとに向きを逆にし（蛇行）、段をまたぐ線を短くする。
 * LR なら層は左から右へ並ぶので、段は上から下へ積む。TB なら段は左から右へ並べる。
 */
export function toWrapped(
  centers: ReadonlyMap<string, Point>,
  sizes: ReadonlyMap<string, CompactBox>,
  direction: CompactDirection,
  gap: number,
): ReadonlyMap<string, Point>[] {
  const horizontal = direction === "LR" || direction === "RL";
  const ranks = toRanks(centers, sizes, horizontal);
  const counts = Array.from({ length: maxBands - 1 }, (_, index) => index + 2);
  return counts
    .filter((count) => count <= ranks.length)
    .map((count) =>
      wrapRanks(centers, sizes, toBands(ranks, splitRanks(ranks, count)), horizontal, gap),
    );
}

type Rank = {
  readonly end: number;
  readonly ids: readonly string[];
  readonly start: number;
};

/** 層の軸（LR なら x）の中心が同じ箱を1つの層にまとめ、層の軸の順に並べる。 */
function toRanks(
  centers: ReadonlyMap<string, Point>,
  sizes: ReadonlyMap<string, CompactBox>,
  horizontal: boolean,
): Rank[] {
  const byCenter = new Map<number, string[]>();
  for (const [id, center] of centers) {
    const key = Math.round(horizontal ? center.x : center.y);
    byCenter.set(key, [...(byCenter.get(key) ?? []), id]);
  }
  return [...byCenter]
    .toSorted(([left], [right]) => left - right)
    .map(([center, ids]) => {
      const half = Math.max(
        ...ids.map((id) => {
          const size = sizes.get(id);
          return (horizontal ? size?.width : size?.height) ?? 0;
        }),
      );
      return { end: center + half / 2, ids, start: center - half / 2 };
    });
}

/** 層の長さがおおよそ等しくなるよう、層を count 段に分ける。段ごとの最初の層の番号を返す。 */
function splitRanks(ranks: readonly Rank[], count: number): number[] {
  const first = ranks[0]?.start ?? 0;
  const total = (ranks.at(-1)?.end ?? 0) - first;
  const thresholds = Array.from(
    { length: count - 1 },
    (_, band) => first + (total * (band + 1)) / count,
  );
  const starts = thresholds.map((threshold) =>
    ranks.findIndex((rank, index) => index > 0 && rank.start >= threshold),
  );
  return [...new Set([0, ...starts.filter((start) => start > 0)])].toSorted((a, b) => a - b);
}

function wrapRanks(
  centers: ReadonlyMap<string, Point>,
  sizes: ReadonlyMap<string, CompactBox>,
  bands: readonly (readonly Rank[])[],
  horizontal: boolean,
  gap: number,
): ReadonlyMap<string, Point> {
  const result = new Map<string, Point>();
  let offset = 0;
  for (const [index, band] of bands.entries()) {
    const ids = band.flatMap((rank) => rank.ids);
    const extent = toCrossExtent(ids, centers, sizes, horizontal);
    const placement = {
      end: band.at(-1)?.end ?? 0,
      horizontal,
      offset: offset - extent.min,
      reversed: index % 2 === 1,
      start: band[0]?.start ?? 0,
    };
    for (const id of ids) result.set(id, placeInBand(centers.get(id), placement));
    offset += extent.max - extent.min + gap;
  }
  return result;
}

/** 段の中の位置。reversed の段は層の向きを逆にする。offset は段の交わる軸の位置。 */
function placeInBand(
  center: Point | undefined,
  placement: {
    readonly end: number;
    readonly horizontal: boolean;
    readonly offset: number;
    readonly reversed: boolean;
    readonly start: number;
  },
): Point {
  const point = center ?? { x: 0, y: 0 };
  const along = placement.horizontal ? point.x : point.y;
  const across = (placement.horizontal ? point.y : point.x) + placement.offset;
  const placed = placement.reversed ? placement.end - along : along - placement.start;
  return placement.horizontal ? { x: placed, y: across } : { x: across, y: placed };
}

function toCrossExtent(
  ids: readonly string[],
  centers: ReadonlyMap<string, Point>,
  sizes: ReadonlyMap<string, CompactBox>,
  horizontal: boolean,
) {
  const ends = ids.flatMap((id) => {
    const center = centers.get(id) ?? { x: 0, y: 0 };
    const size = sizes.get(id);
    const half = ((horizontal ? size?.height : size?.width) ?? 0) / 2;
    const value = horizontal ? center.y : center.x;
    return [value - half, value + half];
  });
  return { max: Math.max(...ends), min: Math.min(...ends) };
}

function toBands(ranks: readonly Rank[], starts: readonly number[]): Rank[][] {
  return starts.map((start, index) => ranks.slice(start, starts[index + 1] ?? ranks.length));
}
