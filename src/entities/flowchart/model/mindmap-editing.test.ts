import { describe, expect, it } from "vite-plus/test";
import { arrangeMindmap, toMindmapArrangement } from "./mindmap-arrangement";
import {
  addMindmapTopic,
  moveMindmapTopics,
  removeMindmapTopics,
  updateMindmapTopic,
  type MindmapPlacement,
} from "./mindmap-editing";
import { toMindmapEntries } from "./mindmap-tree";
import { mindmapTemplate } from "./text-diagram-template";
import type { MindmapDiagram, MindmapTopic } from "./types";

const topic = (id: string, children: readonly MindmapTopic[] = []): MindmapTopic => ({
  children,
  id,
  label: id,
  shape: "default",
});

const diagram: MindmapDiagram = {
  ...mindmapTemplate,
  mindmapModel: {
    root: topic("root", [topic("a", [topic("a1"), topic("a2")]), topic("b", [topic("b1")])]),
  },
};
const blank: MindmapDiagram = { ...diagram, mindmapModel: {} };

function toOutline({ mindmapModel }: MindmapDiagram): string {
  const toText = ({ children, label }: MindmapTopic): string =>
    children.length === 0 ? label : `${label}(${children.map((child) => toText(child)).join(" ")})`;
  return mindmapModel.root === undefined ? "" : toText(mindmapModel.root);
}

function findTopic({ mindmapModel }: MindmapDiagram, id: string): MindmapTopic | undefined {
  return toMindmapEntries(mindmapModel.root).find((entry) => entry.topic.id === id)?.topic;
}

describe("adding topics", () => {
  it("creates the root of a blank mind map", () => {
    expect(toOutline(addMindmapTopic(blank))).toBe("新しいトピック");
  });

  it.each<[MindmapPlacement | undefined, string]>([
    [undefined, "root(a(a1 a2) b(b1) 新しいトピック)"],
    [{ side: "into", topicId: "a" }, "root(a(a1 a2 新しいトピック) b(b1))"],
    [{ side: "after", topicId: "a1" }, "root(a(a1 新しいトピック a2) b(b1))"],
    [{ side: "after", topicId: "root" }, "root(a(a1 a2) b(b1) 新しいトピック)"],
  ])("puts a new topic at %o", (placement, outline) => {
    expect(toOutline(addMindmapTopic(diagram, placement))).toBe(outline);
  });

  it("changes nothing when the place is gone", () => {
    expect(addMindmapTopic(diagram, { side: "after", topicId: "gone" })).toBe(diagram);
  });
});

describe("changing a topic", () => {
  it("keeps the old label when the new one is empty", () => {
    expect(updateMindmapTopic(diagram, { label: "  \n ", topicId: "a" })).toBe(diagram);
    expect(updateMindmapTopic(diagram, { label: " a ", topicId: "a" })).toBe(diagram);
    expect(toOutline(updateMindmapTopic(diagram, { label: " x\ny ", topicId: "b" }))).toBe(
      "root(a(a1 a2) x\ny(b1))",
    );
  });

  it("drops the ID of the file only when the default shape cannot hold it", () => {
    const named: MindmapDiagram = {
      ...diagram,
      mindmapModel: { root: { ...topic("root"), shape: "circle", textId: "center" } },
    };
    const renamed = updateMindmapTopic(named, { label: "旅行", topicId: "root" });
    expect(findTopic(renamed, "root")?.textId).toBe("center");
    const plain = updateMindmapTopic(renamed, { shape: "default", topicId: "root" });
    expect(findTopic(plain, "root")).toEqual({ ...topic("root"), label: "旅行" });
  });
});

describe("arranging the branches", () => {
  it("keeps the arrangement when the topics change", () => {
    const right = arrangeMindmap(diagram, "right");
    const edits = [
      addMindmapTopic(right),
      updateMindmapTopic(right, { label: "x", topicId: "a" }),
      removeMindmapTopics(right, ["a"]),
      moveMindmapTopics(right, { placement: { side: "into", topicId: "b" }, topicIds: ["a"] }),
      addMindmapTopic(arrangeMindmap(blank, "right")),
    ];
    expect(edits.map(({ mindmapModel }) => toMindmapArrangement(mindmapModel))).toEqual(
      edits.map(() => "right"),
    );
  });

  it("goes back to the same diagram, and changes nothing when it is already arranged so", () => {
    const right = arrangeMindmap(diagram, "right");
    expect(arrangeMindmap(right, "both")).toEqual(diagram);
    expect(arrangeMindmap(right, "right")).toBe(right);
    expect(arrangeMindmap(diagram, "both")).toBe(diagram);
  });
});

describe("removing topics", () => {
  it("removes whole branches, but never the root", () => {
    expect(toOutline(removeMindmapTopics(diagram, ["a", "a1", "b1"]))).toBe("root(b)");
    expect(removeMindmapTopics(diagram, ["root"])).toBe(diagram);
  });
});

describe("moving topics", () => {
  it.each<[readonly string[], MindmapPlacement, string]>([
    [["a"], { side: "into", topicId: "b1" }, "root(b(b1(a(a1 a2))))"],
    [["b"], { side: "before", topicId: "a" }, "root(b(b1) a(a1 a2))"],
    [["b1"], { side: "after", topicId: "a1" }, "root(a(a1 b1 a2) b)"],
    [["a1"], { side: "into", topicId: "a" }, "root(a(a2 a1) b(b1))"],
    [["a", "a1", "b1"], { side: "into", topicId: "b" }, "root(b(a(a1 a2) b1))"],
  ])("moves %o to %o", (topicIds, placement, outline) => {
    expect(toOutline(moveMindmapTopics(diagram, { placement, topicIds }))).toBe(outline);
  });

  it.each<[string, readonly string[], MindmapPlacement]>([
    ["itself", ["a"], { side: "into", topicId: "a" }],
    ["its own branch", ["a"], { side: "after", topicId: "a1" }],
    ["a place beside the root", ["a"], { side: "before", topicId: "root" }],
    ["a missing topic", ["a"], { side: "into", topicId: "gone" }],
    ["the place where it already is", ["a2"], { side: "into", topicId: "a" }],
    ["the other side of its neighbour", ["a1"], { side: "before", topicId: "a2" }],
    ["another topic when it is the root", ["root"], { side: "into", topicId: "a" }],
  ])("refuses a move to %s", (_name, topicIds, placement) => {
    expect(moveMindmapTopics(diagram, { placement, topicIds })).toBe(diagram);
  });
});
