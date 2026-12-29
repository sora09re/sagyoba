import { Position } from "@xyflow/react";
import { describe, expect, it } from "vite-plus/test";
import { toCurves, toEndAngles, type FlowEdgeBox } from "../../../../shared/ui/canvas";
import { toFlowEdgeOutline } from "./flow-edge-outline";
import { toFloatingEdgeRoute, toParallelEdgeOffsets } from "./flow-edge-routing";
import type { DiagramPoint } from "../../../../shared/lib/diagram-core";

function box(x: number, y: number, width = 100, height = 40): FlowEdgeBox {
  return { height, outline: "rectangle", width, x, y };
}

describe("toFloatingEdgeRoute", () => {
  it("leaves from the side that faces the target and enters from the side that faces the source", () => {
    // 右のノードから左のノードへ。出る点は右、入る点は左という決まりではなく、向かい合う辺につなぐ。
    const route = toFloatingEdgeRoute(box(400, 40), box(0, 0));

    expect(route.source).toMatchObject({ position: Position.Left, x: 400 });
    expect(route.target).toMatchObject({ position: Position.Right, x: 100 });
  });

  it("connects vertically stacked nodes through their top and bottom sides", () => {
    const route = toFloatingEdgeRoute(box(0, 0), box(0, 200));

    expect(route.source).toMatchObject({ position: Position.Bottom, x: 50, y: 40 });
    expect(route.target).toMatchObject({ position: Position.Top, x: 50, y: 200 });
  });

  it("places the end on the diamond outline instead of the bounding box", () => {
    const diamond: FlowEdgeBox = { ...box(300, 0, 100, 100), outline: "diamond" };
    const route = toFloatingEdgeRoute(box(0, 30), diamond);

    expect(route.target.x).toBeCloseTo(300, 5);
    expect(route.target.y).toBeCloseTo(50, 5);

    const diagonal = toFloatingEdgeRoute(box(500, 400, 100, 100), diamond);

    // 斜めから来る線は、外接する四角の角ではなく、ひし形の辺の上に端を置く。
    const { x, y } = diagonal.target;
    expect(Math.abs(x - 350) / 50 + Math.abs(y - 50) / 50).toBeCloseTo(1, 5);
  });

  it("draws a straight line wherever the other node is", () => {
    const targets = [box(0, 200), box(-150, 160), box(150, 160), box(274, 46), box(400, 400)];

    for (const target of targets) {
      for (const offset of [0, 18]) {
        const {
          labelPoint,
          path,
          source,
          target: end,
        } = toFloatingEdgeRoute(box(0, 0), target, offset);
        for (const bend of toBends(path)) {
          expect(bend).toBeCloseTo(0, 5);
        }
        expect(labelPoint.x).toBeCloseTo((source.x + end.x) / 2, 5);
        expect(labelPoint.y).toBeCloseTo((source.y + end.y) / 2, 5);
      }
    }
  });

  it("tells the angles at which the line leaves both nodes", () => {
    const angles = toEndAngles(toFloatingEdgeRoute(box(0, 0), box(300, 300)).path);
    expect(angles?.source).toBeCloseTo(45, 5);
    expect(angles?.target).toBeCloseTo(-135, 5);
    expect(toEndAngles(toFloatingEdgeRoute(box(0, 0), box(0, 0)).path)).toBeUndefined();
  });

  it("detours with a single arc and keeps diagonal parallel edges on the outlines", () => {
    const detour = toFloatingEdgeRoute(box(0, 0), box(200, 300), 0, [box(160, 160)]);
    const [first, second] = toBends(detour.path);
    expect(detour.labelSide).toBeDefined();
    expect(toCurves(detour.path)).toHaveLength(1);
    expect(Math.sign(first)).toBe(Math.sign(second));

    for (const offset of [-18, 18]) {
      const { x, y } = toFloatingEdgeRoute(box(0, 0), box(300, 300), offset).source;
      expect(Math.max(Math.abs(x - 50) / 50, Math.abs(y - 20) / 20)).toBeCloseTo(1, 5);
    }
  });

  it("shifts parallel edges sideways so that they do not overlap", () => {
    // ずらす向きは線の向きで決まるので、行きと戻りに同じずらし量を渡すと中心線の両側に分かれる。
    const forward = toFloatingEdgeRoute(box(0, 0), box(300, 0), 18);
    const backward = toFloatingEdgeRoute(box(300, 0), box(0, 0), 18);

    // 高さ 40 のノードでは、角から外れないように、ずらす量を半分の高さの 0.8 倍（16）までにする。
    expect(forward.source.y).toBeCloseTo(36, 5);
    expect(backward.target.y).toBeCloseTo(4, 5);
    expect(forward.labelPoint.y).not.toBeCloseTo(backward.labelPoint.y, 0);
  });

  it("draws a self loop over the top right corner", () => {
    const route = toFloatingEdgeRoute(box(0, 0), box(0, 0));

    expect(route.source).toMatchObject({ position: Position.Top, y: 0 });
    expect(route.target).toMatchObject({ position: Position.Right, x: 100 });
    expect(route.labelPoint.y).toBeLessThan(0);
  });

  it("detours around a node that lies on the straight line and puts the label outside", () => {
    const blocker = box(200, 0);
    const route = toFloatingEdgeRoute(box(0, 0), box(400, 0), 0, [blocker]);

    expect(Math.abs(route.labelPoint.y - 20)).toBeGreaterThan(20 + 20 - 1);
    expect([Position.Top, Position.Bottom]).toContain(route.labelSide);
    expect(toFloatingEdgeRoute(box(0, 0), box(400, 0), 0, [box(200, 200)]).labelSide).toBe(
      undefined,
    );
  });
});

describe("smooth changes while a node moves", () => {
  it("turns the arrow little by little when the target goes around the source", () => {
    const angles = Array.from({ length: 361 }, (_, degree) => {
      const radian = (degree * Math.PI) / 180;
      const target = box(250 * Math.cos(radian), 250 * Math.sin(radian));

      return toArrowAngle(toFloatingEdgeRoute(box(0, 0), target).path);
    });
    const turns = toSteps(angles, toTurn);

    // 箱の角をまたいで出入りする辺が変わるときも、矢印の向きは急に変わらない。
    expect(Math.max(...turns)).toBeLessThan(6);
  });

  it("bends the line little by little when another node comes closer", () => {
    // 上から近づいてくる箱を 1px ずつ下げる。中心が線に届くまでは、同じ側（下）へよける。
    const labels = Array.from(
      { length: 100 },
      (_, step) =>
        toFloatingEdgeRoute(box(0, 0), box(400, 0), 0, [box(200, step - 101)]).labelPoint.y,
    );
    const moves = toSteps(labels, (from, to) => Math.abs(to - from));

    expect(labels[0]).toBeCloseTo(20, 5);
    expect(labels.at(-1)).toBeGreaterThan(55);
    expect(Math.max(...moves)).toBeLessThan(2);
  });
});

/** 曲線の前半と後半が、どちらへどれだけ曲がるか（外積の符号が向き）。 */
function toBends(path: string): readonly [number, number] {
  const [start, first, second, end] = toCurves(path)[0] ?? [];

  if (start === undefined || first === undefined || second === undefined || end === undefined) {
    throw new Error(`Not a curve: ${path}`);
  }

  return [toTurnArea(start, first, second), toTurnArea(first, second, end)];
}

function toTurnArea(from: DiagramPoint, middle: DiagramPoint, to: DiagramPoint): number {
  return (middle.x - from.x) * (to.y - middle.y) - (middle.y - from.y) * (to.x - middle.x);
}

/** 線の終わりで矢印が向く角度。 */
function toArrowAngle(path: string): number {
  const [, , control, end] = toCurves(path).at(-1) ?? [];

  if (control === undefined || end === undefined) {
    throw new Error(`Not a curve: ${path}`);
  }

  return (Math.atan2(end.y - control.y, end.x - control.x) * 180) / Math.PI;
}

/** 隣り合う値の変化の大きさ。 */
function toSteps(
  values: readonly number[],
  toChange: (from: number, to: number) => number,
): readonly number[] {
  return values.slice(1).map((value, index) => toChange(values[index] ?? value, value));
}

function toTurn(from: number, to: number): number {
  const turn = Math.abs(to - from) % 360;

  return Math.min(turn, 360 - turn);
}

describe("toParallelEdgeOffsets", () => {
  it("splits edges in both directions between the same nodes to opposite sides", () => {
    const offsets = toParallelEdgeOffsets([
      { id: "request", source: "user", target: "api" },
      { id: "response", source: "api", target: "user" },
      { id: "only", source: "api", target: "db" },
      { id: "loop", source: "api", target: "api" },
    ]);

    // 向きの違う2本は、同じ符号のずらし量でも中心線の反対側に出る（ずらす向きは線の向きで決まる）。
    expect(offsets.get("request")).toBe(18);
    expect(offsets.get("response")).toBe(18);
    expect(offsets.get("only")).toBe(0);
    expect(offsets.has("loop")).toBe(false);
  });
});

describe("toFlowEdgeOutline", () => {
  it("uses the outline that matches the node shape", () => {
    expect(toFlowEdgeOutline("decision")).toBe("diamond");
    expect(toFlowEdgeOutline("circle")).toBe("ellipse");
    expect(toFlowEdgeOutline("rounded")).toBe("rectangle");
    expect(toFlowEdgeOutline(42)).toBe("rectangle");
  });
});
