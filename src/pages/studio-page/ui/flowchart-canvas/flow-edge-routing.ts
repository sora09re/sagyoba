import { Position } from "@xyflow/react";
import { byOrder } from "../../../../shared/lib/ordered-items";
import type { FlowchartDiagram } from "../../../../entities/flowchart";
import { toPointOnCurve, type Curve } from "./flow-edge-curve";
import {
  curveHitsBox,
  toDetourRoute,
  toDetourWaypoint,
  type DetourWaypoint,
} from "./flow-edge-detour";
import {
  toBoxCenter,
  toFacingPosition,
  toOutlinePoint,
  type FlowEdgeBox,
  type FlowEdgeOutlineEnd,
  type FlowEdgeRoute,
} from "./flow-edge-outline";
import { toCanvasNodeIdFromFlowchartEndpoint } from "./flow-group-anchor-id";
import type { FlowPoint } from "./flow-node-geometry";

type EdgeEnds = {
  readonly id: string;
  readonly source: string;
  readonly target: string;
};

type ArcBase = {
  readonly normal: FlowPoint;
  readonly offset: number;
  /** まっすぐ結んだときの端。 */
  readonly sourceEnd: FlowEdgeOutlineEnd;
  readonly targetEnd: FlowEdgeOutlineEnd;
};

/** 同じ2つの要素の間にある線どうしの間隔。ラベルが重ならないように広めにとる。 */
const parallelEdgeSpacing = 36;
const selfLoopSize = 36;
/** 両端から、弧を引っ張る点までのどこに制御点を置くか。円の弧に近い丸みになる割合。 */
const arcRoundness = 0.62;
/** ほかのノードをよける弧を、深くしていくときの割合。 */
const detourBowSteps = [1, 1.3, 1.7, 2.2] as const;
/** よける弧と、よけられるノードのあいだに最低限空ける幅。 */
const detourArcMargin = 8;

/**
 * 2つの要素の中心を結ぶ線が、それぞれの外形と交わる点に線の端を置く（React Flow の floating edges と同じ考え方）。
 * 決まった辺の点に固定しないので、相手がどこにあっても近い側からつながり、回り込みや交差が起きにくい。
 * `offset` は中心を結ぶ線から垂直にずらす量で、同じ2つの要素の間の線を並べて引くために使う。
 * 線はまっすぐ引く。`obstacles` はほかのノードで、まっすぐ引くとその上を通るときだけ、近い側へ曲げてよける。
 */
export function toFloatingEdgeRoute(
  source: FlowEdgeBox,
  target: FlowEdgeBox,
  offset = 0,
  obstacles: readonly FlowEdgeBox[] = [],
): FlowEdgeRoute {
  if (isSameBox(source, target)) {
    return toSelfLoopRoute(source);
  }

  const sourceCenter = toBoxCenter(source);
  const targetCenter = toBoxCenter(target);
  const normal = toUnitNormal(sourceCenter, targetCenter);
  const sourceEnd = toOutlinePoint(source, targetCenter, normal, offset);
  const targetEnd = toOutlinePoint(target, sourceCenter, normal, offset);
  const waypoint = toDetourWaypoint(sourceEnd, targetEnd, obstacles);

  const base = { normal, offset, sourceEnd, targetEnd };

  return waypoint === undefined
    ? toRoute(toArc(source, target, base, 0))
    : (toDetourArcRoute(source, target, base, waypoint, obstacles) ??
        toDetourRoute(source, target, waypoint, normal, offset));
}

/**
 * ほかのノードを1本の弧でよける線。よける点に届く深さから始め、当たるあいだは深くする。
 * どの深さでも当たるときは undefined。
 */
function toDetourArcRoute(
  source: FlowEdgeBox,
  target: FlowEdgeBox,
  base: ArcBase,
  waypoint: DetourWaypoint,
  obstacles: readonly FlowEdgeBox[],
): FlowEdgeRoute | undefined {
  const { direction, distance, ratio } = waypoint;
  const side = Math.sign(direction.x * base.normal.x + direction.y * base.normal.y);
  const bow = (side * distance) / (3 * ratio * (1 - ratio) * arcRoundness);
  const arc = detourBowSteps
    .map((step) => toArc(source, target, base, bow * step))
    .find(({ curve }) => !obstacles.some((box) => curveHitsBox(curve, box, detourArcMargin)));

  return arc === undefined
    ? undefined
    : { ...toRoute(arc), labelSide: toFacingPosition(direction.x, direction.y) };
}

function toRoute(arc: ReturnType<typeof toArc>): FlowEdgeRoute {
  const [start, first, second, end] = arc.curve.map(({ x, y }) => `${x} ${y}`);

  return {
    labelPoint: toPointOnCurve(arc.curve, 0.5),
    path: `M ${start} C ${first}, ${second}, ${end}`,
    source: arc.source,
    target: arc.target,
  };
}

/** 両端から同じ1点へ引っ張った弧。`bow` が 0 ならまっすぐになる。端は、その点の方向にある外形の点に置く。 */
function toArc(source: FlowEdgeBox, target: FlowEdgeBox, base: ArcBase, bow: number) {
  const { normal, offset, sourceEnd, targetEnd } = base;
  const pull = {
    x: (sourceEnd.x + targetEnd.x) / 2 + normal.x * bow,
    y: (sourceEnd.y + targetEnd.y) / 2 + normal.y * bow,
  };
  // ずらした線でも弧を引っ張る向きが変わらないように、ずらす前の点へ向ける。
  const aim = { x: pull.x - normal.x * offset, y: pull.y - normal.y * offset };
  const start = bow === 0 ? sourceEnd : toOutlinePoint(source, aim, normal, offset);
  const end = bow === 0 ? targetEnd : toOutlinePoint(target, aim, normal, offset);
  const curve: Curve = [start, toward(start, pull), toward(end, pull), end];

  return { curve, source: start, target: end };
}

function toward(from: FlowPoint, to: FlowPoint): FlowPoint {
  return {
    x: from.x + (to.x - from.x) * arcRoundness,
    y: from.y + (to.y - from.y) * arcRoundness,
  };
}

/**
 * 同じ2つの要素の間にある線に、重ならないためのずらし量を割り当てる。
 * 向きをそろえて数えるので、行きと戻りの線は中心線の両側に分かれる。1本だけなら 0 にする。
 */
export function toParallelEdgeOffsets(edges: readonly EdgeEnds[]): ReadonlyMap<string, number> {
  const edgesByPair = new Map<string, EdgeEnds[]>();

  for (const edge of edges) {
    if (edge.source !== edge.target) {
      const key = toPairKey(edge);
      edgesByPair.set(key, [...(edgesByPair.get(key) ?? []), edge]);
    }
  }

  const offsets = new Map<string, number>();

  for (const pairEdges of edgesByPair.values()) {
    for (const [index, edge] of pairEdges.entries()) {
      const centeredIndex = index - (pairEdges.length - 1) / 2;
      const direction = edge.source < edge.target ? 1 : -1;
      offsets.set(edge.id, centeredIndex * parallelEdgeSpacing * direction);
    }
  }

  return offsets;
}

/** 図のすべての線（ノードとグループのどちらの端も含む）について、並べて引くためのずらし量を求める。 */
export function toDiagramParallelEdgeOffsets(
  diagram: FlowchartDiagram,
): ReadonlyMap<string, number> {
  return toParallelEdgeOffsets(
    diagram.edges.toSorted(byOrder).map((edge) => ({
      id: edge.id,
      source: toCanvasNodeIdFromFlowchartEndpoint(edge.from),
      target: toCanvasNodeIdFromFlowchartEndpoint(edge.to),
    })),
  );
}

function toPairKey(edge: EdgeEnds): string {
  return edge.source < edge.target
    ? `${edge.source}\n${edge.target}`
    : `${edge.target}\n${edge.source}`;
}

function isSameBox(source: FlowEdgeBox, target: FlowEdgeBox): boolean {
  return (
    source.x === target.x &&
    source.y === target.y &&
    source.width === target.width &&
    source.height === target.height
  );
}

/** 中心を結ぶ線に垂直な単位ベクトル。向きはどちらの端から見ても同じになるよう、線の向きから決める。 */
function toUnitNormal(from: FlowPoint, to: FlowPoint): FlowPoint {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const length = Math.hypot(deltaX, deltaY);

  return length === 0 ? { x: 0, y: 0 } : { x: -deltaY / length, y: deltaX / length };
}
/** 自分自身への線。右上の角をまたぐ輪にして、上の辺から出て右の辺に戻る。 */
function toSelfLoopRoute(box: FlowEdgeBox): FlowEdgeRoute {
  const right = box.x + box.width;
  const source = {
    position: Position.Top,
    x: right - Math.min(box.width / 4, selfLoopSize),
    y: box.y,
  };
  const target = {
    position: Position.Right,
    x: right,
    y: box.y + Math.min(box.height / 4, selfLoopSize),
  };
  const apex = { x: right + selfLoopSize, y: box.y - selfLoopSize };
  const path = [
    `M ${source.x} ${source.y}`,
    `C ${source.x} ${apex.y}, ${apex.x} ${apex.y}, ${apex.x} ${(apex.y + target.y) / 2}`,
    `S ${apex.x} ${target.y}, ${target.x} ${target.y}`,
  ].join(" ");

  return {
    labelPoint: { x: apex.x - selfLoopSize / 4, y: apex.y - selfLoopSize / 4 },
    path,
    source,
    target,
  };
}
