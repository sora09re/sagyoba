import { array, assert, integer, property, record } from "fast-check";
import { expect, it } from "vite-plus/test";
import { createLinePointGrid } from "./line-point-grid";

const position = integer({ max: 400, min: -400 });
const point = record({ x: position, y: position });
const box = record({
  height: integer({ max: 200, min: 0 }),
  width: integer({ max: 200, min: 0 }),
  x: position,
  y: position,
});

function isInside(
  target: { height: number; width: number; x: number; y: number },
  { x, y }: { x: number; y: number },
) {
  return (
    x > target.x && x < target.x + target.width && y > target.y && y < target.y + target.height
  );
}

it("counts the same points as looking at every point", () => {
  assert(
    property(array(point), array(point), box, (own, other, target) => {
      const countPoints = createLinePointGrid([
        { id: "own", points: own },
        { id: "other", points: other },
      ]);
      const inside = other.filter((candidate) => isInside(target, candidate));
      expect(countPoints(target, "own")).toBe(inside.length);
    }),
  );
});
