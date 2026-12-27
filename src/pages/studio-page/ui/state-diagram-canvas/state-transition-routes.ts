import type { StateBounds } from "../../../../entities/state-diagram";
import {
  contains,
  isInside,
  separateLabels,
  sidePoint,
  spreadOnSide,
  toDetour,
  toNestedRoute,
  toSelfLoop,
  toStraight,
  type Point,
  type Side,
  type TransitionRoute,
} from "./state-transition-paths";
import { toDetourSides } from "./state-transition-detours";
import { toLanes, toObstacles, type DetourLanes } from "./state-transition-lanes";

export type { TransitionRoute } from "./state-transition-paths";

/**
 * 遷移の線の道筋を、状態の枠の位置から決める（React Flow のつなぐ点の位置は使わない）。
 * - 自己遷移は、状態の左の辺に小さな輪として描く。
 * - 間にほかの状態がない遷移は、向かい合う辺どうしをまっすぐつなぐ。
 * - 間にほかの状態がある遷移と、複合状態の外の上（左）へ戻る遷移は、ほかの状態を通らない外側を回り込む道筋にする。
 *   回り込む線どうしが重ならないよう、外側へ1本ずつずらす。
 * - 同じ辺に複数の線がつながるときは、辺の上に並べて離す。往復する2本も別々の点・道筋になる。
 * - ラベルは線の上に置き、ほかのラベルと重なるときは少しずらす。
 */

export type TransitionRouteInput = {
  readonly fromStateId: string;
  readonly id: string;
  readonly text: string;
  readonly toStateId: string;
};

export type TransitionRoutesInput = {
  readonly boundsById: ReadonlyMap<string, StateBounds>;
  /** 状態ごとに、それを含む複合状態（祖先）の ID。 */
  readonly ancestorIdsById: ReadonlyMap<string, readonly string[]>;
  readonly transitions: readonly TransitionRouteInput[];
};

export type Plan =
  | { readonly kind: "self"; readonly transition: TransitionRouteInput }
  | {
      readonly kind: "nested";
      readonly from: StateBounds;
      readonly to: StateBounds;
      readonly transition: TransitionRouteInput;
    }
  | {
      readonly fromSide: Side;
      readonly kind: "detour" | "straight";
      readonly toSide: Side;
      readonly transition: TransitionRouteInput;
    };

type Endpoint = {
  readonly key: string;
  readonly side: Side;
  readonly sortValue: number;
  readonly stateId: string;
};

export function toTransitionRoutes(
  input: TransitionRoutesInput,
): ReadonlyMap<string, TransitionRoute> {
  const plans = input.transitions.flatMap((transition) => toPlan(input, transition) ?? []);
  const endpoints = plans.flatMap((plan) => toEndpoints(input, plan));
  const ports = toPorts(input, endpoints);
  const lanes = toLanes(input, plans, ports);
  const routes = new Map<string, TransitionRoute>();
  for (const plan of plans) {
    routes.set(plan.transition.id, toRoute(input, endpoints, plan, ports, lanes));
  }
  return separateLabels(routes, input.transitions);
}

function toPlan(input: TransitionRoutesInput, transition: TransitionRouteInput): Plan | undefined {
  const from = input.boundsById.get(transition.fromStateId);
  const to = input.boundsById.get(transition.toStateId);
  if (from === undefined || to === undefined) return undefined;
  if (transition.fromStateId === transition.toStateId) return { kind: "self", transition };
  if (contains(from, to) || contains(to, from)) return { from, kind: "nested", to, transition };
  return toSidePlan(input, transition, from, to);
}

/** 向かい合う辺。 */
const facingSides = {
  above: ["top", "bottom"],
  below: ["bottom", "top"],
  left: ["left", "right"],
  right: ["right", "left"],
} as const;

/** 間に状態や、戻るときに越える枠があれば回り込む。それ以外は向かい合う辺をつなぐ。 */
function toSidePlan(
  input: TransitionRoutesInput,
  transition: TransitionRouteInput,
  from: StateBounds,
  to: StateBounds,
): Plan {
  const relation = toRelation(from, to);
  const vertical = relation === "below" || relation === "above";
  const isBackward = relation === "above" || relation === "left";
  const [fromSide, toSide] = facingSides[relation];
  const obstacles = toObstacles(input, transition, isBackward);
  const blocked = isBlocked(obstacles, sidePoint(from, fromSide), sidePoint(to, toSide));
  if (!blocked) return { fromSide, kind: "straight", toSide, transition };
  const preferred = vertical ? "right" : "bottom";
  return { ...toDetourSides(input, transition, from, to, preferred), kind: "detour", transition };
}

function toRelation(from: StateBounds, to: StateBounds): "above" | "below" | "left" | "right" {
  if (to.y >= from.y + from.height) return "below";
  if (to.y + to.height <= from.y) return "above";
  return to.x + to.width / 2 >= from.x + from.width / 2 ? "right" : "left";
}

/** 2点を結ぶまっすぐな線が、よけるものを通るか。 */
function isBlocked(obstacles: readonly StateBounds[], start: Point, end: Point): boolean {
  for (let step = 1; step < 24; step += 1) {
    const point = {
      x: start.x + ((end.x - start.x) * step) / 24,
      y: start.y + ((end.y - start.y) * step) / 24,
    };
    if (obstacles.some((bounds) => isInside(bounds, point))) return true;
  }
  return false;
}

/** 同じ辺につながる線の端を、辺の上に等間隔に並べる。 */
function toPorts(
  input: TransitionRoutesInput,
  allEndpoints: readonly Endpoint[],
): ReadonlyMap<string, Point> {
  const groups = new Map<string, Endpoint[]>();
  for (const endpoint of allEndpoints) {
    const groupKey = `${endpoint.stateId}:${endpoint.side}`;
    groups.set(groupKey, [...(groups.get(groupKey) ?? []), endpoint]);
  }
  const ports = new Map<string, Point>();
  for (const endpoints of groups.values()) {
    const sorted = endpoints.toSorted((left, right) => left.sortValue - right.sortValue);
    sorted.forEach((endpoint, index) => {
      const bounds = input.boundsById.get(endpoint.stateId);
      if (bounds === undefined) return;
      ports.set(
        endpoint.key,
        spreadOnSide(bounds, endpoint.side, (index + 1) / (sorted.length + 1)),
      );
    });
  }
  return ports;
}

function toEndpoints(input: TransitionRoutesInput, plan: Plan): Endpoint[] {
  if (plan.kind === "self" || plan.kind === "nested") return [];
  const { fromStateId, id, toStateId } = plan.transition;
  const from = input.boundsById.get(fromStateId);
  const to = input.boundsById.get(toStateId);
  if (from === undefined || to === undefined) return [];
  if (plan.kind === "straight") {
    return [
      {
        key: `${id}:from`,
        side: plan.fromSide,
        sortValue: alongSide(to, plan.fromSide),
        stateId: fromStateId,
      },
      {
        key: `${id}:to`,
        side: plan.toSide,
        sortValue: alongSide(from, plan.toSide),
        stateId: toStateId,
      },
    ];
  }
  return [
    {
      key: `${id}:from`,
      side: plan.fromSide,
      sortValue: toDetourOrder(from, to, plan.fromSide),
      stateId: fromStateId,
    },
    {
      key: `${id}:to`,
      side: plan.toSide,
      sortValue: toDetourOrder(to, from, plan.toSide),
      stateId: toStateId,
    },
  ];
}

/**
 * 回り込む線の端の並び。まっすぐな線より後ろ（辺の外側寄り）に置き、遠くまで回る線ほど辺の端に寄せる。
 * こうすると、外側を回る線と内側を回る線が、出入りするところで交わらない。
 */
function toDetourOrder(self: StateBounds, other: StateBounds, side: Side): number {
  const span = alongSide(other, side) - alongSide(self, side);
  return 100_000 + (span > 0 ? -Math.abs(span) : Math.abs(span));
}

function alongSide(other: StateBounds, side: Side): number {
  return side === "top" || side === "bottom"
    ? other.x + other.width / 2
    : other.y + other.height / 2;
}

function toRoute(
  input: TransitionRoutesInput,
  endpoints: readonly Endpoint[],
  plan: Plan,
  ports: ReadonlyMap<string, Point>,
  lanes: ReadonlyMap<string, DetourLanes>,
): TransitionRoute {
  const { id } = plan.transition;
  if (plan.kind === "self") {
    const stateId = plan.transition.fromStateId;
    return toSelfLoop(
      input.boundsById.get(stateId),
      plan.transition.text,
      toSelfLoopSide(endpoints, stateId),
    );
  }
  if (plan.kind === "nested") return toNestedRoute(plan.from, plan.to);
  const start = ports.get(`${id}:from`) ?? { x: 0, y: 0 };
  const end = ports.get(`${id}:to`) ?? { x: 0, y: 0 };
  if (plan.kind === "straight") return toStraight(start, end);
  return toDetour(start, end, plan.fromSide, plan.toSide, lanes.get(id) ?? { from: 0, to: 0 });
}

/** 自己遷移の輪を置く辺。ほかの線がつながっていない（少ない）辺を選ぶ。 */
function toSelfLoopSide(endpoints: readonly Endpoint[], stateId: string): Side {
  const sides: readonly Side[] = ["right", "top", "left", "bottom"];
  const count = (side: Side) =>
    endpoints.filter((endpoint) => endpoint.stateId === stateId && endpoint.side === side).length;
  return sides.reduce((best, side) => (count(side) < count(best) ? side : best));
}
