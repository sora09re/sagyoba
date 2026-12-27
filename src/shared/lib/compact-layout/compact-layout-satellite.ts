import { hasOverlap, packAlong } from "./compact-layout-geometry";
import type { Point } from "./compact-layout-types";

/**
 * 矢印の多い箱（ハブ）を真ん中に置き、ほかの箱を上下左右に置く並べ方の案。
 * ほかの箱は、ハブの中でつながるノードに近い辺の外に、そのノードとそろう位置に置くので、線がまっすぐになりやすい。
 */

type SatelliteLeaf = {
  readonly height: number;
  readonly id: string;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

export type SatelliteBox = {
  readonly height: number;
  readonly id: string;
  readonly leaves?: readonly SatelliteLeaf[];
  readonly width: number;
};

export type SatelliteEdge = { readonly source: string; readonly target: string };

export type SatelliteOptions = {
  /** 左右に置く箱とハブの間。線のラベルが入るように広くとる。 */
  readonly horizontalGap: number;
  /** 同じ辺に並べる箱どうしの間。 */
  readonly separation: number;
  readonly targetAspect: number;
  /** 上下に置く箱とハブの間。 */
  readonly verticalGap: number;
};

type Side = "bottom" | "left" | "right" | "top";

/** ハブの外に置く箱。desired はハブの中心から見た、そろえたい位置（辺に沿った向き）。 */
type Satellite = {
  readonly box: SatelliteBox;
  readonly desired: Point;
  /** ハブの中でつながるノードの数。 */
  readonly links: number;
  readonly sides: readonly Side[];
};

/** ハブの中で、ほかの箱とつながるノードの数がこれより少なければ、この並べ方を作らない。 */
const minSatellites = 3;

/**
 * ハブを真ん中に置く案を返す。ハブにつながらない箱があるときや、箱が重なるときは作らない。
 * 案は2つで、それぞれの箱をいちばん近い辺に置く案と、縦横比が目安に近づくよう2番目に近い辺も使う案。
 */
export function toSatelliteCandidates(
  boxes: readonly SatelliteBox[],
  leafEdges: readonly SatelliteEdge[],
  options: SatelliteOptions,
): ReadonlyMap<string, Point>[] {
  const owners = toOwners(boxes);
  const hub = findHub(boxes, leafEdges, owners);
  if (hub === undefined) return [];
  const satellites = boxes
    .filter((box) => box.id !== hub.id)
    .map((box) => toSatellite(box, hub, leafEdges, owners));
  if (satellites.some((satellite) => satellite === undefined)) return [];
  const placed = satellites.filter((satellite) => satellite !== undefined);
  return [assignNearest(placed), assignBalanced(placed, hub, options)]
    .map((sides) => placeSatellites(hub, placed, sides, options))
    .filter((centers) => !hasOverlap(centers, boxes));
}

function toOwners(boxes: readonly SatelliteBox[]): ReadonlyMap<string, string> {
  return new Map(
    boxes.flatMap((box) => (box.leaves ?? [box]).map((leaf) => [leaf.id, box.id] as const)),
  );
}

/** ほかの箱とつながる線がいちばん多い箱。ほかのすべての箱とつながっていなければ無し。 */
function findHub(
  boxes: readonly SatelliteBox[],
  leafEdges: readonly SatelliteEdge[],
  owners: ReadonlyMap<string, string>,
): SatelliteBox | undefined {
  const neighbors = toNeighbors(boxes, leafEdges, owners);
  const counts = boxes.map((box) => ({ box, count: neighbors.get(box.id)?.size ?? 0 }));
  const best = counts.reduce((left, right) => (right.count > left.count ? right : left), {
    box: undefined as SatelliteBox | undefined,
    count: 0,
  });
  return best.count >= minSatellites && best.count === boxes.length - 1 ? best.box : undefined;
}

/** 箱ごとの、線でつながるほかの箱。 */
function toNeighbors(
  boxes: readonly SatelliteBox[],
  leafEdges: readonly SatelliteEdge[],
  owners: ReadonlyMap<string, string>,
): ReadonlyMap<string, ReadonlySet<string>> {
  const neighbors = new Map(boxes.map((box) => [box.id, new Set<string>()] as const));
  for (const edge of leafEdges) {
    const source = owners.get(edge.source);
    const target = owners.get(edge.target);
    if (source === undefined || target === undefined || source === target) continue;
    neighbors.get(source)?.add(target);
    neighbors.get(target)?.add(source);
  }
  return neighbors;
}

/** 箱がつながるハブの中のノードの位置（ハブの中心から見た位置）と、近い順の辺。 */
function toSatellite(
  box: SatelliteBox,
  hub: SatelliteBox,
  leafEdges: readonly SatelliteEdge[],
  owners: ReadonlyMap<string, string>,
): Satellite | undefined {
  const hubLeaves = new Map(
    (hub.leaves ?? [{ ...hub, x: 0, y: 0 }]).map((leaf) => [leaf.id, leaf]),
  );
  const links = leafEdges.flatMap((edge) => toLink(edge, box.id, hubLeaves, owners));
  if (links.length === 0) return undefined;
  const centers = links.map(({ leaf }) => ({
    x: leaf.x + leaf.width / 2 - hub.width / 2,
    y: leaf.y + leaf.height / 2 - hub.height / 2,
  }));
  const desired = {
    x: centers.reduce((sum, point) => sum + point.x, 0) / centers.length,
    y: centers.reduce((sum, point) => sum + point.y, 0) / centers.length,
  };
  const incoming = links.filter((link) => link.incoming).length * 2 >= links.length;
  return { box, desired, links: links.length, sides: rankSides(desired, hub, incoming) };
}

/** 箱とハブの中のノードを結ぶ線なら、そのノードと、線がハブへ向かうか（incoming）を返す。 */
function toLink(
  edge: SatelliteEdge,
  boxId: string,
  hubLeaves: ReadonlyMap<string, SatelliteLeaf>,
  owners: ReadonlyMap<string, string>,
): { readonly incoming: boolean; readonly leaf: SatelliteLeaf }[] {
  const toHub = owners.get(edge.source) === boxId ? hubLeaves.get(edge.target) : undefined;
  if (toHub !== undefined) return [{ incoming: true, leaf: toHub }];
  const fromHub = owners.get(edge.target) === boxId ? hubLeaves.get(edge.source) : undefined;
  return fromHub === undefined ? [] : [{ incoming: false, leaf: fromHub }];
}

/**
 * 辺を近い順に並べる。距離はハブの幅・高さで割った値で比べる。
 * 同じくらいなら、矢印の元（ハブへ向かう線の箱）は上と左、先は下と右を先にする。
 */
function rankSides(desired: Point, hub: SatelliteBox, incoming: boolean): Side[] {
  const bias = (side: Side) =>
    (incoming ? side === "top" || side === "left" : side === "bottom" || side === "right")
      ? -0.05
      : 0;
  const distances: [Side, number][] = [
    ["top", desired.y / hub.height + 0.5],
    ["bottom", 0.5 - desired.y / hub.height],
    ["left", desired.x / hub.width + 0.5],
    ["right", 0.5 - desired.x / hub.width],
  ];
  return distances
    .map(([side, distance]) => ({ distance: distance + bias(side), side }))
    .toSorted((left, right) => left.distance - right.distance)
    .map(({ side }) => side);
}

function assignNearest(satellites: readonly Satellite[]): ReadonlyMap<string, Side> {
  return new Map(satellites.map((satellite) => [satellite.box.id, satellite.sides[0] ?? "right"]));
}

/**
 * 近い辺から2つを候補にし、置いた後の縦横比が目安に近くなるほうに置く。
 * ハブの中の2つ以上のノードにつながる箱は、遠い辺に置くと線がほかのノードをよけて交わりやすいので、近い辺に置く。
 */
function assignBalanced(
  satellites: readonly Satellite[],
  hub: SatelliteBox,
  options: SatelliteOptions,
): ReadonlyMap<string, Side> {
  const sides = new Map<string, Side>();
  for (const satellite of satellites) {
    const choices = satellite.sides.slice(0, satellite.links > 1 ? 1 : 2);
    const best = choices
      .map((side) => {
        const trial = new Map(sides).set(satellite.box.id, side);
        return {
          side,
          value: aspectDistance(estimateSize(hub, satellites, trial, options), options),
        };
      })
      .reduce((left, right) => (right.value < left.value ? right : left));
    sides.set(satellite.box.id, best.side);
  }
  return sides;
}

function aspectDistance(size: { height: number; width: number }, options: SatelliteOptions) {
  return Math.abs(Math.log(size.width / Math.max(1, size.height) / options.targetAspect));
}

/** 辺ごとに箱を並べたときの、全体のおおよその幅と高さ。 */
function estimateSize(
  hub: SatelliteBox,
  satellites: readonly Satellite[],
  sides: ReadonlyMap<string, Side>,
  options: SatelliteOptions,
) {
  const on = (side: Side) => satellites.filter((item) => sides.get(item.box.id) === side);
  const along = (items: readonly Satellite[], key: "height" | "width") =>
    items.reduce((sum, item) => sum + item.box[key], 0) +
    Math.max(0, items.length - 1) * options.separation;
  const width =
    Math.max(hub.width, along(on("top"), "width"), along(on("bottom"), "width")) +
    across(on("left"), "width", options.horizontalGap) +
    across(on("right"), "width", options.horizontalGap);
  const height =
    Math.max(hub.height, along(on("left"), "height"), along(on("right"), "height")) +
    across(on("top"), "height", options.verticalGap) +
    across(on("bottom"), "height", options.verticalGap);
  return { height, width };
}

/** 辺の外に並べた箱の厚み（ハブとの間を含む）。 */
function across(items: readonly Satellite[], key: "height" | "width", gap: number): number {
  return items.length === 0 ? 0 : Math.max(...items.map((item) => item.box[key])) + gap;
}

/** ハブの中心を (0, 0) にして、辺ごとに箱を置く。 */
function placeSatellites(
  hub: SatelliteBox,
  satellites: readonly Satellite[],
  sides: ReadonlyMap<string, Side>,
  options: SatelliteOptions,
): ReadonlyMap<string, Point> {
  const centers = new Map<string, Point>([[hub.id, { x: 0, y: 0 }]]);
  const sideList: Side[] = ["top", "bottom", "left", "right"];
  for (const side of sideList) {
    const items = satellites.filter((item) => sides.get(item.box.id) === side);
    for (const [id, point] of placeSide(hub, items, side, options)) centers.set(id, point);
  }
  return centers;
}

function placeSide(
  hub: SatelliteBox,
  items: readonly Satellite[],
  side: Side,
  options: SatelliteOptions,
): [string, Point][] {
  const vertical = side === "top" || side === "bottom";
  const size = (item: Satellite) => (vertical ? item.box.width : item.box.height);
  const along = packAlong(
    items.map((item) => ({
      desired: vertical ? item.desired.x : item.desired.y,
      size: size(item),
    })),
    options.separation,
  );
  return items.map((item, index) => {
    const position = along[index] ?? 0;
    const offset = toSideOffset(hub, item.box, side, options);
    return [item.box.id, vertical ? { x: position, y: offset } : { x: offset, y: position }];
  });
}

/** 辺から外へ向かう位置。箱のハブ側の辺を、ハブから gap だけ離す。 */
function toSideOffset(
  hub: SatelliteBox,
  box: SatelliteBox,
  side: Side,
  options: SatelliteOptions,
): number {
  const offsets = {
    bottom: hub.height / 2 + options.verticalGap + box.height / 2,
    left: -(hub.width / 2 + options.horizontalGap + box.width / 2),
    right: hub.width / 2 + options.horizontalGap + box.width / 2,
    top: -(hub.height / 2 + options.verticalGap + box.height / 2),
  };
  return offsets[side];
}
