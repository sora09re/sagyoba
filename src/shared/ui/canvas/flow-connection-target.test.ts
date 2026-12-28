import { describe, expect, it } from "vite-plus/test";
import { findConnectionTarget } from "./flow-connection-target";

function node(id: string, x: number, y: number, width = 100, height = 40) {
  return { id, measured: { height, width }, position: { x, y }, type: "flow-node" };
}

describe("findConnectionTarget", () => {
  const from = node("from", 0, 0);

  it("finds the node under the point, and the upper one when nodes overlap", () => {
    const nodes = [from, node("lower", 200, 0), node("upper", 250, 10)];

    expect(findConnectionTarget(nodes, { x: 210, y: 5 }, from)).toBe("lower");
    expect(findConnectionTarget(nodes, { x: 260, y: 20 }, from)).toBe("upper");
  });

  it("finds nothing on an empty place or on the node where the line starts", () => {
    expect(findConnectionTarget([from], { x: 400, y: 400 }, from)).toBeUndefined();
    expect(findConnectionTarget([from], { x: 50, y: 20 }, from)).toBeUndefined();
  });

  it("finds the innermost group on an empty place inside its frame", () => {
    const nodes = [
      group("outer", 200, 0, 600, 400),
      group("inner", 250, 50, 300, 200),
      node("inside", 280, 80),
      from,
    ];

    expect(findConnectionTarget(nodes, { x: 500, y: 200 }, from)).toBe("inner");
    expect(findConnectionTarget(nodes, { x: 700, y: 300 }, from)).toBe("outer");
    expect(findConnectionTarget(nodes, { x: 300, y: 100 }, from)).toBe("inside");
  });

  it("does not connect a group and what is inside it", () => {
    const outer = group("outer", 0, 0, 600, 400);
    const inner = group("inner", 50, 50, 300, 200);
    const inside = node("inside", 80, 80);
    const nodes = [outer, inner, inside, node("outside", 700, 50)];

    // グループから、その中の箱やグループへ。
    expect(findConnectionTarget(nodes, { x: 90, y: 90 }, outer)).toBeUndefined();
    expect(findConnectionTarget(nodes, { x: 300, y: 200 }, outer)).toBeUndefined();
    expect(findConnectionTarget(nodes, { x: 710, y: 60 }, outer)).toBe("outside");
    // 箱から、その箱が入っているグループへ。
    expect(findConnectionTarget(nodes, { x: 300, y: 200 }, inside)).toBeUndefined();
    expect(findConnectionTarget(nodes, { x: 500, y: 300 }, inside)).toBeUndefined();
  });
});

function group(id: string, x: number, y: number, width: number, height: number) {
  return { ...node(id, x, y, width, height), type: "flow-group-anchor" };
}
