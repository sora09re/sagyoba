import { describe, expect, it } from "vite-plus/test";
import { addSequenceFragmentBranch } from "../model/sequence-fragment-branches";
import { sequenceDiagramTemplate } from "../model/sequence-template";
import { wrapSequenceItemsInFragment } from "../model/sequence-fragment-editing";
import { createSequenceTimelineLayout } from "./sequence-canvas-timeline";

const loop = wrapSequenceItemsInFragment(sequenceDiagramTemplate, {
  itemIds: ["message_1"],
  kind: "loop",
});

describe("createSequenceTimelineLayout", () => {
  it("gives a frame a header row before its messages and an end row after them", () => {
    const layout = createSequenceTimelineLayout(loop);

    expect(layout.rows.map((row) => row.type)).toEqual([
      "fragment-start",
      "message",
      "fragment-end",
      "message",
    ]);
    expect(layout.containers.get("extension_1")).toMatchObject({ endRow: 2, startRow: 0 });
    expect(layout.slotById.get("message_1")).toEqual({
      parentId: "extension_1",
      sectionId: undefined,
    });
  });

  it("keeps an empty branch visible so a message can be dropped into it", () => {
    const alt = addSequenceFragmentBranch(
      wrapSequenceItemsInFragment(sequenceDiagramTemplate, { itemIds: ["message_1"], kind: "alt" }),
      { fragmentId: "extension_1" },
    );
    const layout = createSequenceTimelineLayout(alt);

    expect(layout.rows.map((row) => row.type)).toEqual([
      "fragment-start",
      "message",
      "fragment-branch",
      "empty",
      "fragment-end",
      "message",
    ]);
    expect(layout.gaps.filter((gap) => gap.at === "center")).toEqual([
      {
        ancestors: ["extension_1"],
        at: "center",
        row: 3,
        target: { parentId: "extension_1", sectionId: "branch_1" },
      },
    ]);
  });

  it("offers separate drop places inside and outside the end of a frame", () => {
    const layout = createSequenceTimelineLayout(loop);
    const insideEnd = layout.gaps.find((gap) => gap.row === 2);
    const afterEnd = layout.gaps.find((gap) => gap.row === 3);

    expect(insideEnd?.target).toEqual({ parentId: "extension_1", sectionId: undefined });
    expect(afterEnd?.target).toEqual({ beforeItemId: "message_2" });
  });
});
