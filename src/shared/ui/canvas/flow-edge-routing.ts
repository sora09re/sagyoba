import { Position } from "@xyflow/react";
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
import type { FlowPoint } from "../../lib/geometry";

type EdgeEnds = {
  readonly id: string;
  readonly source: string;
  readonly target: string;
};

type ArcBase = {
  readonly normal: FlowPoint;
  readonly offset: number;
  readonly sourceEnd: FlowEdgeOutlineEnd;
  readonly targetEnd: FlowEdgeOutlineEnd;
};

const parallelEdgeSpacing = 36;
const selfLoopSize = 36;
const arcRoundness = 0.62;
const detourBowSteps = [1, 1.3, 1.7, 2.2] as const;
const detourArcMargin = 8;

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

function toArc(source: FlowEdgeBox, target: FlowEdgeBox, base: ArcBase, bow: number) {
  const { normal, offset, sourceEnd, targetEnd } = base;
  const pull = {
    x: (sourceEnd.x + targetEnd.x) / 2 + normal.x * bow,
    y: (sourceEnd.y + targetEnd.y) / 2 + normal.y * bow,
  };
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

function toUnitNormal(from: FlowPoint, to: FlowPoint): FlowPoint {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const length = Math.hypot(deltaX, deltaY);

  return length === 0 ? { x: 0, y: 0 } : { x: -deltaY / length, y: deltaX / length };
}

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
