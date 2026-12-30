import { assert, property } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { layoutMindmap, type MindmapTopicLayout } from "./mindmap-layout";
import { mindmapRootArbitrary } from "./mindmap-topic-arbitrary";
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

function toCenterY({ position, size }: MindmapTopicLayout): number {
  return position.y + size.height / 2;
}

describe("mind map layout", () => {
  it("never overlaps two topics", () => {
    assert(
      property(mindmapRootArbitrary, (root) => {
        const layouts = layoutMindmap({ root });
        const overlaps = layouts.flatMap((layout, index) =>
          layouts.slice(index + 1).filter((other) => isOverlapping(layout, other)),
        );
        expect(overlaps).toEqual([]);
      }),
    );
  });

  it("grows every topic to the right of its parent", () => {
    assert(
      property(mindmapRootArbitrary, (root) => {
        const layouts = layoutMindmap({ root });
        const gaps = layouts.flatMap(({ position, size, topic: { children } }) =>
          children.map(({ id }) => findLayout(layouts, id).position.x - position.x - size.width),
        );
        expect(gaps.filter((gap) => gap <= 0)).toEqual([]);
      }),
    );
  });

  it("stacks the children from top to bottom around the middle of their parent", () => {
    const branch = topic("branch", [topic("a"), topic("b"), topic("c")]);
    const layouts = layoutMindmap({ root: topic("root", [branch, topic("last")]) });
    const [a, b, c, last] = ["a", "b", "c", "last"].map((id) => toCenterY(findLayout(layouts, id)));
    expect([a, b, c, last].toSorted((left, right) => left - right)).toEqual([a, b, c, last]);
    expect(toCenterY(findLayout(layouts, "branch"))).toBe(b);
  });

  it("gives the same label more room at the root than below it", () => {
    const layouts = layoutMindmap({ root: topic("旅行", [{ ...topic("旅行"), id: "child" }]) });
    const [root, child] = layouts.map(({ size }) => size);
    expect(root.width).toBeGreaterThan(child.width);
    expect(root.height).toBeGreaterThan(child.height);
  });

  it("makes room for every line of a label", () => {
    const [short, long, broken] = ["旅行", "旅行の計画を立てる".repeat(6), "旅行\nの\n計画"].map(
      (label) => layoutMindmap({ root: topic(label) })[0].size,
    );
    expect(long.width).toBeLessThan(360);
    expect(long.height).toBeGreaterThan(short.height);
    expect(broken.height).toBeGreaterThan(short.height);
    expect(broken.width).toBe(short.width);
  });

  it("has nothing to place without a root", () => {
    expect(layoutMindmap({})).toEqual([]);
  });
});
