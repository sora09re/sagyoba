import { describe, expect, it } from "vite-plus/test";
import { arrangeCompact } from "./compact-layout";
import type { CompactEdge, CompactOptions, Point } from "./compact-layout-types";

const options: CompactOptions = {
  direction: "TB",
  edgesep: 24,
  nodesep: 56,
  ranksep: 72,
  rotatable: true,
  wrappable: true,
};

function toBoxes(ids: readonly string[]) {
  return ids.map((id) => ({ height: 48, id, width: 140 }));
}

function toEdges(pairs: readonly string[]): CompactEdge[] {
  return pairs.map((pair) => {
    const [source = "", target = ""] = pair.split(">");
    return { id: pair, labelHeight: 0, labelWidth: 0, source, target };
  });
}

function centerOf(centers: ReadonlyMap<string, Point>, id: string): Point {
  const center = centers.get(id);
  if (center === undefined) throw new Error(`missing ${id}`);
  return center;
}

/** 縦か横にまっすぐな線の数。 */
function countAligned(centers: ReadonlyMap<string, Point>, edges: readonly CompactEdge[]): number {
  return edges.filter((edge) => {
    const from = centerOf(centers, edge.source);
    const to = centerOf(centers, edge.target);
    return Math.abs(from.x - to.x) < 1 || Math.abs(from.y - to.y) < 1;
  }).length;
}

describe("compact layout", () => {
  it("puts a box with many lines between the boxes it connects to", () => {
    const edges = toEdges(["hub>a", "hub>b", "c>hub", "d>hub", "a>e", "b>f"]);
    const centers = arrangeCompact(toBoxes(["hub", "a", "b", "c", "d", "e", "f"]), edges, options);
    const hub = centerOf(centers, "hub");
    const others = ["a", "b", "c", "d"].map((id) => centerOf(centers, id));
    expect(others.some((point) => point.x < hub.x - 1)).toBe(true);
    expect(others.some((point) => point.x > hub.x + 1)).toBe(true);
    expect(countAligned(centers, edges)).toBe(edges.length);
  });

  it("lines up branches that meet again", () => {
    const edges = toEdges(["a>b", "b>c", "b>d", "c>e", "e>f", "d>f", "f>g"]);
    const centers = arrangeCompact(toBoxes(["a", "b", "c", "d", "e", "f", "g"]), edges, options);
    expect(countAligned(centers, edges)).toBeGreaterThanOrEqual(edges.length - 1);
  });

  it("lines up a box with the far end of a wide frame", () => {
    const frame = {
      height: 120,
      id: "frame",
      leaves: [
        { height: 48, id: "left", width: 140, x: 36, y: 36 },
        { height: 48, id: "right", width: 140, x: 624, y: 36 },
      ],
      weight: 2,
      width: 800,
    };
    const boxes = [...toBoxes(["above", "below"]), frame];
    const leafEdges = toEdges(["above>left", "right>below"]);
    const centers = arrangeCompact(boxes, toEdges(["above>frame", "frame>below"]), {
      ...options,
      leafEdges,
      rotatable: false,
      wrappable: false,
    });
    const left = centerOf(centers, "frame").x - 400;
    expect(centerOf(centers, "above").x).toBeCloseTo(left + 36 + 70);
    expect(centerOf(centers, "below").x).toBeCloseTo(left + 624 + 70);
  });

  it("returns the same places for the same diagram", () => {
    const edges = toEdges(["a>b", "a>c", "a>d", "b>e", "c>e", "d>f", "e>f"]);
    const boxes = toBoxes(["a", "b", "c", "d", "e", "f"]);
    expect([...arrangeCompact(boxes, edges, options)]).toEqual([
      ...arrangeCompact(boxes, edges, options),
    ]);
  });
});
