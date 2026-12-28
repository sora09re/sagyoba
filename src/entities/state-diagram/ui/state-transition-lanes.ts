import type { StateBounds } from "../model/state-diagram-geometry";
import {
  labelHeight,
  toLabelWidth,
  type Plan,
  type Point,
  type Side,
  type TransitionRouteInput,
  type TransitionRoutesInput,
} from "./state-transition-paths";

const detourGap = 16;
const laneStep = 16;

export type DetourLanes = { readonly from: number; readonly to: number };

export function toObstacles(
  input: TransitionRoutesInput,
  transition: TransitionRouteInput,
  includeFrames: boolean,
): StateBounds[] {
  const fromAncestors = input.ancestorIdsById.get(transition.fromStateId) ?? [];
  const toAncestors = input.ancestorIdsById.get(transition.toStateId) ?? [];
  return [...input.boundsById].flatMap(([id, bounds]) => {
    if (id === transition.fromStateId || id === transition.toStateId) return [];
    const inFrom = fromAncestors.includes(id);
    const inTo = toAncestors.includes(id);
    if (inFrom && inTo) return [];
    if ((inFrom || inTo) && !includeFrames) return [];
    return [bounds];
  });
}

type LaneUse = {
  readonly base: number;
  readonly high: number;
  readonly low: number;
  readonly planId: string;
  readonly side: Side;
};

export function toLanes(
  input: TransitionRoutesInput,
  plans: readonly Plan[],
  ports: ReadonlyMap<string, Point>,
): ReadonlyMap<string, DetourLanes> {
  const uses = plans.flatMap((plan) => {
    if (plan.kind !== "detour") return [];
    const { fromSide, toSide, transition } = plan;
    const start = ports.get(`${transition.id}:from`) ?? { x: 0, y: 0 };
    const end = ports.get(`${transition.id}:to`) ?? { x: 0, y: 0 };
    return [...new Set([fromSide, toSide])].map((side) => {
      const { high, low } = toBand(side, start, end);
      return {
        base: toLaneBase(input, transition, side, start, end),
        high,
        low,
        planId: transition.id,
        side,
      };
    });
  });
  const positions = toLanePositions(uses);
  return new Map(
    plans.flatMap((plan) => {
      if (plan.kind !== "detour") return [];
      const { id } = plan.transition;
      const from = positions.get(`${id}:${plan.fromSide}`) ?? 0;
      return [[id, { from, to: positions.get(`${id}:${plan.toSide}`) ?? from }] as const];
    }),
  );
}

function toLanePositions(uses: readonly LaneUse[]): ReadonlyMap<string, number> {
  const positions = new Map<string, number>();
  const placed: { readonly lane: number; readonly use: LaneUse }[] = [];
  for (const use of uses.toSorted(
    (left, right) => left.high - left.low - (right.high - right.low),
  )) {
    const taken = new Set(
      placed
        .filter(
          (other) =>
            other.use.side === use.side && other.use.low <= use.high && use.low <= other.use.high,
        )
        .map((other) => other.lane),
    );
    let lane = 0;
    while (taken.has(lane)) lane += 1;
    placed.push({ lane, use });
    positions.set(`${use.planId}:${use.side}`, use.base + lane * laneStep * toOutward(use.side));
  }
  return positions;
}

function isVerticalLane(side: Side): boolean {
  return side === "left" || side === "right";
}

function toOutward(side: Side): number {
  return side === "left" || side === "top" ? -1 : 1;
}

function toBand(side: Side, start: Point, end: Point) {
  const [from, to] = isVerticalLane(side) ? [start.y, end.y] : [start.x, end.x];
  return { high: Math.max(from, to), low: Math.min(from, to) };
}

export function toLaneBase(
  input: TransitionRoutesInput,
  transition: TransitionRouteInput,
  side: Side,
  start: Point,
  end: Point,
): number {
  const { high, low } = toBand(side, start, end);
  const isVertical = isVerticalLane(side);
  const ends = [transition.fromStateId, transition.toStateId].flatMap(
    (id) => input.boundsById.get(id) ?? [],
  );
  const inBand = toObstacles(input, transition, true).filter((bounds) =>
    isVertical
      ? bounds.y <= high && bounds.y + bounds.height >= low
      : bounds.x <= high && bounds.x + bounds.width >= low,
  );
  const outward = toOutward(side);
  const edges = [...ends, ...inBand].map((bounds) => outward * toOuterEdge(bounds, side));
  const { text } = transition;
  const labelClearance =
    text === "" ? 0 : (isVertical ? toLabelWidth(text) / 2 : labelHeight / 2) + 4;
  return outward * (Math.max(...edges) + Math.max(detourGap, labelClearance));
}

function toOuterEdge(bounds: StateBounds, side: Side): number {
  return {
    bottom: bounds.y + bounds.height,
    left: bounds.x,
    right: bounds.x + bounds.width,
    top: bounds.y,
  }[side];
}
