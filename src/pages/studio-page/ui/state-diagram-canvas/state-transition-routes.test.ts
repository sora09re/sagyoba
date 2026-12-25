import { describe, expect, it } from "vite-plus/test";
import {
  layoutStateDiagram,
  stateDiagramTemplate,
  toStateBoundsMap,
  type StateBounds,
} from "../../../../entities/flowchart";
import {
  toTransitionRoutes,
  type TransitionRoute,
  type TransitionRouteInput,
} from "./state-transition-routes";

type Point = { readonly x: number; readonly y: number };

const box = (x: number, y: number, width = 120, height = 48): StateBounds => ({
  height,
  width,
  x,
  y,
});

function routesOf(
  boundsById: Record<string, StateBounds>,
  transitions: readonly (readonly [string, string, string?])[],
  ancestors: Record<string, readonly string[]> = {},
): ReadonlyMap<string, TransitionRoute> {
  const inputs: TransitionRouteInput[] = transitions.map(
    ([fromStateId, toStateId, text = ""], index) => ({
      fromStateId,
      id: `t${index}`,
      text,
      toStateId,
    }),
  );
  return toTransitionRoutes({
    ancestorIdsById: new Map(Object.entries(ancestors)),
    boundsById: new Map(Object.entries(boundsById)),
    transitions: inputs,
  });
}

function routeOf(routes: ReadonlyMap<string, TransitionRoute>, id: string): TransitionRoute {
  const route = routes.get(id);
  if (route === undefined) throw new Error(`missing route ${id}`);
  return route;
}

/** path の中の座標をすべて取り出す（M・L・C・Q の点）。 */
function pointsOf(route: TransitionRoute): Point[] {
  const numbers = [...route.path.matchAll(/-?\d+(?:\.\d+)?/gu)].map((match) => Number(match[0]));
  return numbers.flatMap((value, index) =>
    index % 2 === 0 ? [{ x: value, y: numbers[index + 1] ?? 0 }] : [],
  );
}

function endOf(route: TransitionRoute): Point {
  const points = pointsOf(route);
  return points.at(-1) ?? { x: Number.NaN, y: Number.NaN };
}

function isInside(bounds: StateBounds, point: Point): boolean {
  return (
    point.x > bounds.x &&
    point.x < bounds.x + bounds.width &&
    point.y > bounds.y &&
    point.y < bounds.y + bounds.height
  );
}

function isOnBorder(bounds: StateBounds, point: Point): boolean {
  const onX = point.x === bounds.x || point.x === bounds.x + bounds.width;
  const onY = point.y === bounds.y || point.y === bounds.y + bounds.height;
  const withinX = point.x >= bounds.x && point.x <= bounds.x + bounds.width;
  const withinY = point.y >= bounds.y && point.y <= bounds.y + bounds.height;
  return (onX && withinY) || (onY && withinX);
}

function laneX(points: readonly Point[]): number {
  return Math.max(...points.map((point) => point.x));
}

function firstY(points: readonly Point[]): number {
  return points[0]?.y ?? Number.NaN;
}

/** 高さ halfHeight * 2 のラベルを y に置いても、状態の上下にかからないか。 */
function isAwayFrom(state: StateBounds, y: number, halfHeight: number): boolean {
  return y + halfHeight <= state.y || y - halfHeight >= state.y + state.height;
}

describe("state transition routes", () => {
  it("draws a self transition as a small loop beside the state", () => {
    const a = box(0, 0);
    const route = routeOf(routesOf({ A: a }, [["A", "A", "retry"]]), "t0");
    const points = pointsOf(route);
    expect(points.every((point) => !isInside(a, point))).toBe(true);
    expect(isOnBorder(a, endOf(route))).toBe(true);
    expect(Math.max(...points.map((point) => point.x)) - (a.x + a.width)).toBeLessThanOrEqual(40);
  });

  it("separates the two lines of a round trip and their labels", () => {
    const routes = routesOf({ A: box(0, 0), B: box(300, 0) }, [
      ["A", "B", "submit"],
      ["B", "A", "cancel"],
    ]);
    const there = routeOf(routes, "t0");
    const back = routeOf(routes, "t1");
    expect(there.path).not.toBe(back.path);
    expect(Math.abs(there.label.y - back.label.y)).toBeGreaterThanOrEqual(20);
  });

  it("routes a transition back up around the states in between", () => {
    const bounds = { A: box(0, 0), B: box(0, 120), C: box(0, 240) };
    const route = routeOf(routesOf(bounds, [["C", "A", "reset"]]), "t0");
    expect(pointsOf(route).every((point) => !isInside(bounds.B, point))).toBe(true);
    // 最後は A の右の辺に、外側から入る（矢印の向きが分かる）。
    expect(endOf(route).x).toBe(120);
    expect(pointsOf(route).at(-2)?.x).toBeGreaterThan(120);
  });

  it("does not cross nested back transitions where they leave the state", () => {
    const routes = routesOf({ A: box(0, 0), B: box(0, 120), C: box(0, 240) }, [
      ["C", "A", "reset"],
      ["C", "B", "back"],
    ]);
    const outer = pointsOf(routeOf(routes, "t0"));
    const inner = pointsOf(routeOf(routes, "t1"));
    expect(laneX(outer)).toBeGreaterThan(laneX(inner));
    // 外側を回る線ほど、辺の端（下）から出る。
    expect(firstY(outer)).toBeGreaterThan(firstY(inner));
  });

  it("spreads lines that enter the same side of a state", () => {
    const routes = routesOf({ A: box(0, 0), B: box(-200, 200), C: box(200, 200) }, [
      ["B", "A"],
      ["C", "A"],
      ["A", "B"],
    ]);
    const ends = [...routes.values()].map((route) => endOf(route));
    expect(new Set(ends.map((point) => `${point.x},${point.y}`)).size).toBe(ends.length);
  });

  it("goes around a state in the way of a forward transition", () => {
    const bounds = { A: box(0, 0), B: box(0, 120), C: box(0, 240) };
    const route = routeOf(routesOf(bounds, [["A", "C"]]), "t0");
    expect(pointsOf(route).every((point) => !isInside(bounds.B, point))).toBe(true);
  });

  it("goes outside the composite when a state inside returns to the parent level", () => {
    const bounds = { A: box(0, 0), E: box(28, 180), W: box(0, 128, 176, 128) };
    const route = routeOf(
      routesOf(bounds, [["E", "A", "abort"]], { A: [], E: ["W"], W: [] }),
      "t0",
    );
    // 枠（x が 0 から 176）の外を通る。
    expect(Math.max(...pointsOf(route).map((point) => Math.abs(point.x - 88)))).toBeGreaterThan(88);
  });
});

describe("改行した遷移のラベル", () => {
  it("改行したラベルどうしも、行の数の高さだけ離す", () => {
    const bounds = { A: box(0, 0), B: box(300, 0) };
    const lines = ["submit", "[valid]", "/ save"];
    const routes = routesOf(bounds, [
      ["A", "B", lines.join("\n")],
      ["B", "A", lines.join("\n")],
    ]);
    const gap = Math.abs(routeOf(routes, "t0").label.y - routeOf(routes, "t1").label.y);
    expect(gap).toBeGreaterThanOrEqual(24 + (lines.length - 1) * 19);
  });

  it("整列した図では、往復する遷移の改行したラベルが状態に重ならない", () => {
    const lines = ["submit", "the order", "again"];
    const { stateModel = { states: [], transitions: [] } } = layoutStateDiagram({
      ...stateDiagramTemplate,
      stateModel: {
        states: ["A", "B"].map((id, index) => ({ id, kind: "state", label: id, order: index + 1 })),
        transitions: [
          { fromStateId: "A", id: "t0", label: lines.join("\n"), order: 1, toStateId: "B" },
          { fromStateId: "B", id: "t1", label: lines.join("\n"), order: 2, toStateId: "A" },
        ],
      },
    });
    const states = [...toStateBoundsMap(stateModel).values()];
    const routes = routesOf(Object.fromEntries(toStateBoundsMap(stateModel)), [
      ["A", "B", lines.join("\n")],
      ["B", "A", lines.join("\n")],
    ]);
    const halfHeight = (24 + (lines.length - 1) * 19) / 2;

    for (const { label } of routes.values()) {
      expect(states.every((state) => isAwayFrom(state, label.y, halfHeight))).toBe(true);
    }
  });

  it("自己遷移の改行したラベルを、いちばん長い行の幅だけ状態から離す", () => {
    const routes = ["retry", "retry\nlater"].map((text) =>
      routeOf(routesOf({ A: box(0, 0) }, [["A", "A", text]]), "t0"),
    );
    expect(routes[1]?.label).toEqual(routes[0]?.label);
  });
});
