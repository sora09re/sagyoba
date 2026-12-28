import { Graph } from "dagre-d3-es/src/graphlib/graph.js";
import { layout } from "dagre-d3-es/src/dagre/layout.js";
import { measureTangle, normalize, toBounds, toRects } from "./compact-layout-geometry";
import { toGridCandidates } from "./compact-layout-grid";
import { reorderByLeaves, toWrapped } from "./compact-layout-ranks";
import { toSteps } from "./compact-layout-grid-cost";
import { straighten } from "./compact-layout-straighten";
import { toSatelliteCandidates } from "./compact-layout-satellite";
import type {
  CompactBox,
  CompactDirection,
  CompactEdge,
  CompactOptions,
  Point,
} from "./compact-layout-types";

export type { CompactBox, CompactEdge } from "./compact-layout-types";

/**
 * 横や縦に長くなりすぎない並べ方。dagre で並べた案（書かれた向きと、縦横を入れ替えた向き）と、
 * その層を何段かに折り返した案、矢印の多い箱を真ん中に置く案を作り、縦横比と線のもつれで点を付けて選ぶ。
 */

type Candidate = { readonly centers: ReadonlyMap<string, Point>; readonly preferred: boolean };

/** 画面（1600×1000）に近い縦横比を目指す。 */
const targetAspect = 1.6;
/** 中の要素がこれより少ない並びは、書かれた向きのまま並べる（小さい図の向きを勝手に変えない）。 */
const minBoxesToReshape = 6;

/**
 * 並べ方の案。centers は箱の中心で、いちばん左上の箱の角が (0, 0) になる。
 * crossings は線の交差の数、tangle はそれに線がつないでいない箱の上を通る数を足したもの。score は小さいほど良い。
 * declared は、書かれた向きのまま dagre で並べた案（今までの並べ方）であること。
 */
export type CompactArrangement = {
  readonly aspect: number;
  readonly crossings: number;
  readonly centers: ReadonlyMap<string, Point>;
  readonly declared: boolean;
  readonly score: number;
  readonly tangle: number;
};

/** 今までの並べ方より線がもつれない案のうち、いちばん良い並べ方の、箱の中心の位置を返す。 */
export function arrangeCompact(
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  options: CompactOptions,
): ReadonlyMap<string, Point> {
  return keepUntangled(rankCompactArrangements(boxes, edges, options))[0]?.centers ?? new Map();
}

/**
 * 線の交差が今までの並べ方より増える案を除く。順は変えない。
 * 箱の上を通る線は、キャンバスが線をよけて引くので除く理由にせず、点にだけ数える。
 */
export function keepUntangled<T extends Pick<CompactArrangement, "crossings" | "declared">>(
  arrangements: readonly T[],
): T[] {
  const limit = arrangements.find((arrangement) => arrangement.declared)?.crossings ?? Infinity;
  return arrangements.filter((arrangement) => arrangement.crossings <= limit);
}

/** 並べ方の案を、良い順に返す。 */
export function rankCompactArrangements(
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  options: CompactOptions,
): CompactArrangement[] {
  if (boxes.length === 0) return [];
  const sizes = new Map(boxes.map((box) => [box.id, box] as const));
  const leafEdges = options.leafEdges ?? edges;
  return toCandidates(boxes, edges, options)
    .map((candidate) => {
      const centers = normalize(straighten(candidate.centers, boxes, leafEdges), sizes);
      const bounds = toBounds([...toRects(centers, sizes).values()]);
      const aspect = bounds.width / Math.max(1, bounds.height);
      const { crossings, slanted, tangle } = measureTangle(centers, boxes, leafEdges);
      return {
        aspect,
        crossings,
        centers,
        declared: candidate.preferred,
        // 線が箱の上を通ると、キャンバスは線を曲げてよけるので交差より重く数える。
        score:
          toAspectPenalty(aspect) +
          crossings +
          2 * (tangle - crossings) +
          3 * slanted +
          3 * toBackwardRatio(centers, edges, options.direction) +
          (candidate.preferred ? 0 : 0.25),
        tangle,
      };
    })
    .toSorted((left, right) => left.score - right.score);
}

function toCandidates(
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  options: CompactOptions,
): Candidate[] {
  const declared = runDagre(boxes, edges, options, options.direction);
  const weight = boxes.reduce((sum, box) => sum + (box.weight ?? 1), 0);
  if (boxes.length < 2 || weight < (options.minWeight ?? minBoxesToReshape))
    return [
      { centers: declared, preferred: true },
      ...toGrid([declared], boxes, edges, options, true),
    ];
  const bases = [{ centers: declared, direction: options.direction, preferred: true }];
  if (options.rotatable) {
    const rotated = rotate(options.direction);
    bases.push({
      centers: runDagre(boxes, edges, options, rotated),
      direction: rotated,
      preferred: false,
    });
  }
  const sizes = new Map(boxes.map((box) => [box.id, box] as const));
  const leafEdges = options.leafEdges ?? edges;
  const reordered = bases.map((base) => ({
    centers: reorderByLeaves(base.centers, boxes, leafEdges, base.direction, options.nodesep),
    direction: base.direction,
    preferred: false,
  }));
  const satellites = options.rotatable
    ? toSatelliteCandidates(boxes, leafEdges, toSatelliteOptions(edges, options)).map(
        (centers) => ({ centers, preferred: false }),
      )
    : [];
  const unwrapped = [...bases, ...reordered];
  const wrapped = options.wrappable
    ? unwrapped.flatMap((base) =>
        toWrapped(base.centers, sizes, base.direction, options.ranksep).map((centers) => ({
          centers,
          preferred: false,
        })),
      )
    : [];
  const grid = toGrid(
    bases.map((base) => base.centers),
    boxes,
    edges,
    options,
    !options.rotatable,
  );
  return [...unwrapped, ...wrapped, ...satellites, ...grid].map((candidate) => ({
    centers: candidate.centers,
    preferred: candidate.preferred,
  }));
}

/** 列と行にそろえた案。 */
function toGrid(
  starts: readonly ReadonlyMap<string, Point>[],
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  options: CompactOptions,
  strict: boolean,
): Candidate[] {
  return toGridCandidates(boxes, edges, starts, {
    direction: options.direction,
    horizontalGap: Math.max(options.nodesep, 88),
    strict,
    verticalGap: Math.max(options.nodesep, 72),
  }).map((centers) => ({ centers, preferred: false }));
}

/** ハブを真ん中に置く案の間隔。線のラベルが、ハブと周りの箱の間に入るようにする。 */
function toSatelliteOptions(edges: readonly CompactEdge[], options: CompactOptions) {
  const labelWidth = Math.max(0, ...edges.map((edge) => edge.labelWidth));
  const labelHeight = Math.max(0, ...edges.map((edge) => edge.labelHeight));
  return {
    horizontalGap: Math.max(options.ranksep, labelWidth + 48),
    separation: options.nodesep,
    targetAspect,
    verticalGap: Math.max(options.ranksep, labelHeight + 48),
  };
}

/** 書かれた向きに逆らって戻る線の割合。矢印の多い箱の先は、どこに置いてもよいので数えない。 */
function toBackwardRatio(
  centers: ReadonlyMap<string, Point>,
  edges: readonly CompactEdge[],
  direction: CompactDirection,
): number {
  const degrees = new Map<string, number>();
  for (const id of edges.flatMap((edge) => [edge.source, edge.target])) {
    degrees.set(id, (degrees.get(id) ?? 0) + 1);
  }
  const backward = edges.filter((edge) => {
    const from = centers.get(edge.source);
    const to = centers.get(edge.target);
    if (edge.backward === true || from === undefined || to === undefined) return false;
    const isHub = Math.max(degrees.get(edge.source) ?? 0, degrees.get(edge.target) ?? 0) >= 4;
    return !isHub && toSteps(direction, { x: to.x - from.x, y: to.y - from.y }).forward < -8;
  });
  return backward.length / Math.max(1, edges.length);
}

function rotate(direction: CompactDirection): CompactDirection {
  const rotated = { BT: "RL", LR: "TB", RL: "BT", TB: "LR" } as const;
  return rotated[direction];
}

function runDagre(
  boxes: readonly CompactBox[],
  edges: readonly CompactEdge[],
  options: CompactOptions,
  direction: CompactDirection,
): ReadonlyMap<string, Point> {
  const graph = new Graph({ multigraph: true });
  graph.setGraph({
    edgesep: options.edgesep,
    marginx: 0,
    marginy: 0,
    nodesep: options.nodesep,
    rankdir: direction,
    ranksep: options.ranksep,
  });
  const labels = new Map(
    boxes.map((box) => [box.id, { height: box.height, width: box.width, x: 0, y: 0 }] as const),
  );
  for (const box of boxes) graph.setNode(box.id, labels.get(box.id));
  for (const edge of edges) {
    if (
      edge.backward === true ||
      edge.source === edge.target ||
      !labels.has(edge.source) ||
      !labels.has(edge.target)
    )
      continue;
    graph.setEdge(
      edge.source,
      edge.target,
      { height: edge.labelHeight, labelpos: "c", width: edge.labelWidth },
      edge.id,
    );
  }
  layout(graph, {});
  return new Map([...labels].map(([id, label]) => [id, { x: label.x, y: label.y }] as const));
}

/** 縦横比のずれの点。目安の範囲（1.1〜2.3 ほど）の外では急に重くする。 */
function toAspectPenalty(aspect: number): number {
  const distance = Math.abs(Math.log(aspect / targetAspect));
  return distance + 6 * Math.max(0, distance - Math.log(1.45));
}
