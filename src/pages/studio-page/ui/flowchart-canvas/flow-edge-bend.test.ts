import { Position } from "@xyflow/react";
import { describe, expect, it } from "vite-plus/test";
import { toBentRoute, toEdgeBend, toEditorSide } from "./flow-edge-bend";
import type { FlowEdgeBox } from "../../../../shared/ui/canvas";

function box(x: number, y: number): FlowEdgeBox {
  return { height: 40, outline: "rectangle", width: 100, x, y };
}

const source = box(0, 0);
const target = box(400, 200);

function bendThrough(point: { readonly x: number; readonly y: number }) {
  const bend = toEdgeBend(source, target, point);
  return bend === undefined ? undefined : toBentRoute(source, target, bend);
}

function readEditorSide(other: FlowEdgeBox, across: number) {
  const route = toBentRoute(source, other, { across, along: 0.5 });
  return route === undefined ? undefined : toEditorSide(route);
}

describe("bending an edge by hand", () => {
  it.each([
    { x: 250, y: -80 },
    { x: 100, y: 260 },
    { x: 430, y: 40 },
  ])("passes through the point where the handle was dropped: %o", (point) => {
    const route = bendThrough(point);
    expect(route?.labelPoint.x).toBeCloseTo(point.x, -0.5);
    expect(route?.labelPoint.y).toBeCloseTo(point.y, -0.5);
  });

  it("keeps the same shape when both boxes move together", () => {
    const bend = { across: -0.3, along: 0.4 };
    const before = toBentRoute(source, target, bend);
    const after = toBentRoute(box(70, 30), box(470, 230), bend);
    expect(after?.labelPoint.x).toBeCloseTo(Number(before?.labelPoint.x) + 70);
    expect(after?.labelPoint.y).toBeCloseTo(Number(before?.labelPoint.y) + 30);
  });

  it("becomes exactly straight near the line between the boxes", () => {
    expect(toEdgeBend(box(0, 0), box(400, 0), { x: 250, y: 24 })).toEqual({
      across: 0,
      along: 0.5,
    });
  });

  it("does not bend when the centers of the boxes are the same", () => {
    expect(toEdgeBend(source, source, { x: 0, y: 0 })).toBeUndefined();
    expect(toBentRoute(source, source, { across: 1, along: 0.5 })).toBeUndefined();
  });

  it("puts the name field on the side the line bulges to, or beside a straight line", () => {
    expect(readEditorSide(box(400, 0), -0.4)).toBe(Position.Top);
    expect(readEditorSide(box(400, 0), 0)).toBe(Position.Top);
    expect(readEditorSide(box(0, 300), 0)).toBe(Position.Right);
  });
});
