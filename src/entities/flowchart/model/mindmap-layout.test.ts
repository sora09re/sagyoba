import { assert, property } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { layoutMindmap, type MindmapTopicLayout } from "./mindmap-layout";
import { mindmapModelArbitrary } from "./mindmap-topic-arbitrary";
import type { MindmapTopic } from "./types";

const topic = (label: string, children: readonly MindmapTopic[] = []): MindmapTopic => ({
  children,
  id: label,
  label,
  shape: "default",
});

function isOverlapping(left: MindmapTopicLayout, right: MindmapTopicLayout): boolean {
  return (
    left.position.x < right.position.x + right.size.width &&
    right.position.x < left.position.x + left.size.width &&
    left.position.y < right.position.y + right.size.height &&
    right.position.y < left.position.y + left.size.height
  );
}

function findLayout(layouts: readonly MindmapTopicLayout[], id: string): MindmapTopicLayout {
  const layout = layouts.find((item) => item.topic.id === id);
  if (layout === undefined) throw new Error(`No topic ${id}`);
  return layout;
}

function toGapFromParent(
  layouts: readonly MindmapTopicLayout[],
  { branch, position, size }: MindmapTopicLayout,
): number {
  const parent = findLayout(layouts, branch?.parentId ?? "");
  return branch?.side === "right"
    ? position.x - parent.position.x - parent.size.width
    : parent.position.x - position.x - size.width;
}

function toCenterY({ position, size }: MindmapTopicLayout): number {
  return position.y + size.height / 2;
}

describe("mind map layout", () => {
  it("never overlaps two topics", () => {
    assert(
      property(mindmapModelArbitrary, (model) => {
        const layouts = layoutMindmap(model);
        const overlaps = layouts.flatMap((layout, index) =>
          layouts.slice(index + 1).filter((other) => isOverlapping(layout, other)),
        );
        expect(overlaps).toEqual([]);
      }),
    );
  });

  it("grows every topic away from the root on the side of its branch", () => {
    assert(
      property(mindmapModelArbitrary, (model) => {
        const [center, ...topics] = layoutMindmap(model);
        const layouts = [center, ...topics];
        const gaps = topics.map((layout) => toGapFromParent(layouts, layout));
        expect(gaps.filter((gap) => gap <= 0)).toEqual([]);
      }),
    );
  });

  it("puts the first branches on the right and the rest on the left where the heights balance", () => {
    const tall = topic("tall", [topic("a"), topic("b"), topic("c"), topic("d")]);
    const layouts = layoutMindmap({
      root: topic("root", [tall, topic("x"), topic("y"), topic("z")]),
    });
    const sides = ["tall", "a", "d", "x", "y", "z"].map(
      (id) => findLayout(layouts, id).branch?.side,
    );
    expect(sides).toEqual(["right", "right", "right", "left", "left", "left"]);
    const root = findLayout(layouts, "root");
    expect(root.position.x + root.size.width / 2).toBe(0);
    expect(toCenterY(root)).toBe(0);
    expect(toCenterY(findLayout(layouts, "y"))).toBe(0);
  });

  it("lines up every branch on the right of the root from top to bottom", () => {
    const branches = [topic("a", [topic("a1"), topic("a2")]), topic("b"), topic("c")];
    const root = topic("root", branches);
    const layouts = layoutMindmap({ arrangement: "right", root });
    expect(layouts.slice(1).map(({ branch }) => branch?.side)).toEqual(
      Array.from({ length: 5 }, () => "right"),
    );
    const [a, b, c] = ["a", "b", "c"].map((id) => findLayout(layouts, id));
    expect(a.position.x).toBe(b.position.x);
    expect(b.position.x).toBe(c.position.x);
    expect(toCenterY(a)).toBeLessThan(toCenterY(b));
    expect(toCenterY(b)).toBeLessThan(toCenterY(c));
    const center = findLayout(layouts, "root");
    expect(center.position.x + center.size.width / 2).toBe(0);
    expect(toCenterY(center)).toBe(0);
  });

  it("stacks the children from top to bottom around the middle of their parent", () => {
    const branch = topic("branch", [topic("a"), topic("b"), topic("c")]);
    const layouts = layoutMindmap({ root: topic("root", [branch]) });
    const [a, b, c] = ["a", "b", "c"].map((id) => toCenterY(findLayout(layouts, id)));
    expect([a, b, c].toSorted((left, right) => left - right)).toEqual([a, b, c]);
    expect(toCenterY(findLayout(layouts, "branch"))).toBe(b);
  });
});

describe("topic sizes", () => {
  it("gives the same label more room the closer it is to the root", () => {
    const deep = { ...topic("旅行"), id: "deep" };
    const layouts = layoutMindmap({
      root: topic("旅行", [{ ...topic("旅行", [deep]), id: "branch" }]),
    });
    const [root, branch, leaf] = layouts.map(({ size }) => size);
    expect(root.width).toBeGreaterThan(branch.width);
    expect(root.height).toBeGreaterThan(branch.height);
    expect(branch.width).toBeGreaterThan(leaf.width);
    expect(branch.height).toBeGreaterThan(leaf.height);
  });

  it("makes room for every line of a label", () => {
    const [short, long, broken] = ["旅行", "旅行の計画を立てる".repeat(6), "旅行\nの\n計画"].map(
      (label) => layoutMindmap({ root: topic(label) })[0].size,
    );
    expect(long.width).toBeLessThan(480);
    expect(long.height).toBeGreaterThan(short.height);
    expect(broken.height).toBeGreaterThan(short.height);
    expect(broken.width).toBe(short.width);
  });

  it("has nothing to place without a root", () => {
    expect(layoutMindmap({})).toEqual([]);
  });
});
