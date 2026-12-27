import { describe, expect, it } from "vite-plus/test";
import { toFlowNodeCenter, toFlowNodeSize } from "./flow-node-geometry";

describe("flow node geometry", () => {
  it("calculates centers from the visible node size", () => {
    expect(toFlowNodeCenter({ x: 100, y: 100 }, "process")).toEqual({ x: 170, y: 121 });
    expect(toFlowNodeCenter({ x: 100, y: 100 }, "decision")).toEqual({ x: 170, y: 144 });
  });

  it("expands flexible node widths for long labels", () => {
    expect(toFlowNodeSize("process", "かなり長いノードタイトルです").width).toBeGreaterThan(140);
    expect(toFlowNodeSize("circle", "かなり長いノードタイトルです").width).toBe(72);
  });

  it("改行した名前は、いちばん長い行の幅と、行の数の高さにする", () => {
    const longLine = "かなり長いノードタイトルです";
    const one = toFlowNodeSize("process", longLine);
    const two = toFlowNodeSize("process", `注文\n${longLine}`);
    const three = toFlowNodeSize("process", `注文\n${longLine}\n確認`);

    expect(two.width).toBe(one.width);
    expect(three.width).toBe(one.width);
    expect(two.height).toBeGreaterThan(one.height);
    expect(three.height).toBeGreaterThan(two.height);
  });

  it("1行の名前では、どの形でも決まった高さのまま変えない", () => {
    const shapes = ["process", "decision", "terminal", "circle", "fork", "junction"] as const;

    expect(shapes.map((shape) => toFlowNodeSize(shape, "注文").height)).toEqual(
      shapes.map((shape) => toFlowNodeSize(shape).height),
    );
  });

  it("大きさの決まった丸や棒は、改行しても大きさを変えない", () => {
    const shapes = ["circle", "fork", "junction"] as const;

    expect(shapes.map((shape) => toFlowNodeSize(shape, "注文\n確認"))).toEqual(
      shapes.map((shape) => toFlowNodeSize(shape)),
    );
  });
});
