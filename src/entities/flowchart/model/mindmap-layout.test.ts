import { assert, property } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { layoutMindmap, type MindmapTopicLayout } from "./mindmap-layout";
import { mindmapRootArbitrary } from "./mindmap-topic-arbitrary";
import { mindmapTemplate } from "./text-diagram-template";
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

function toLabels(layouts: readonly MindmapTopicLayout[], side: MindmapTopicLayout["side"]) {
  return layouts.filter((item) => item.side === side).map((item) => item.topic.label);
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

  it("puts the first branches on the right and the rest on the left, from top to bottom", () => {
    const layouts = layoutMindmap(mindmapTemplate.mindmapModel);
    expect(toLabels(layouts, "right")).toEqual(["行き先", "海", "温泉"]);
    expect(toLabels(layouts, "left")).toEqual(["持ち物", "着替え", "カメラ", "予算"]);
  });

  it("splits the branches where both sides have the closest height", () => {
    const tall = topic("tall", [topic("1"), topic("2"), topic("3"), topic("4")]);
    const root = topic("root", [tall, topic("a"), topic("b"), topic("c")]);
    expect(toLabels(layoutMindmap({ root }), "left")).toEqual(["a", "b", "c"]);
  });

  it("makes room for every line of a label", () => {
    const [short, long, broken] = ["旅行", "旅行の計画を立てる".repeat(6), "旅行\nの\n計画"].map(
      (label) => layoutMindmap({ root: topic(label) })[0].size,
    );
    expect(long.width).toBeLessThan(260);
    expect(long.height).toBeGreaterThan(short.height);
    expect(broken.height).toBeGreaterThan(short.height);
    expect(broken.width).toBe(short.width);
  });

  it("has nothing to place without a root", () => {
    expect(layoutMindmap({})).toEqual([]);
  });
});
