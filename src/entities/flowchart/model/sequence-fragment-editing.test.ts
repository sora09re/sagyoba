import { describe, expect, it } from "vite-plus/test";
import { findSequenceFragment } from "./sequence-extension";
import {
  addSequenceFragmentBranch,
  changeSequenceFragmentKind,
  removeSequenceFragmentBranch,
} from "./sequence-fragment-branches";
import {
  moveSequenceItem,
  removeSequenceFragment,
  unwrapSequenceFragment,
  wrapSequenceItemsInFragment,
} from "./sequence-fragment-editing";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { sequenceDiagramTemplate } from "./sequence-template";
import type { SequenceDiagram } from "./types";

const diagram: SequenceDiagram = {
  ...sequenceDiagramTemplate,
  messages: ["一", "二", "三", "四"].map((label, index) => ({
    fromParticipantId: "participant_1",
    id: `message_${index + 1}`,
    label,
    order: index + 1,
    toParticipantId: "participant_2",
    type: "sync",
  })),
};

function toBody(target: SequenceDiagram): string[] {
  return generateSequenceMermaid(target)
    .split("\n")
    .filter((line) => !line.startsWith("  participant ") && line !== "sequenceDiagram")
    .map((line) => line.replace("participant_1->>participant_2: ", "→"));
}

function newFragmentId(before: SequenceDiagram, after: SequenceDiagram): string {
  const ids = new Set((before.extensions ?? []).map((extension) => extension.id));

  return (after.extensions ?? []).find((extension) => !ids.has(extension.id))?.id ?? "";
}

describe("wrapSequenceItemsInFragment", () => {
  it("wraps the selected messages and what lies between them", () => {
    const wrapped = wrapSequenceItemsInFragment(diagram, {
      itemIds: ["message_3", "message_2"],
      kind: "loop",
    });

    expect(toBody(wrapped)).toEqual([
      "  →一",
      "  loop 繰り返し条件",
      "    →二",
      "    →三",
      "  end",
      "  →四",
    ]);
  });

  it("nests a new frame inside an existing frame", () => {
    const loop = wrapSequenceItemsInFragment(diagram, {
      itemIds: ["message_1", "message_4"],
      kind: "loop",
    });
    const alt = wrapSequenceItemsInFragment(loop, { itemIds: ["message_2"], kind: "alt" });
    const withElse = addSequenceFragmentBranch(alt, { fragmentId: newFragmentId(loop, alt) });

    expect(toBody(withElse)).toEqual([
      "  loop 繰り返し条件",
      "    →一",
      "    alt 条件",
      "      →二",
      "    else その他",
      "    end",
      "    →三",
      "    →四",
      "  end",
    ]);
  });

  it("wraps the outer frame when the selection spans two branches", () => {
    const alt = wrapSequenceItemsInFragment(diagram, {
      itemIds: ["message_1", "message_2"],
      kind: "alt",
    });
    const altId = newFragmentId(diagram, alt);
    const withElse = addSequenceFragmentBranch(alt, { fragmentId: altId });
    const branchId = "branch_1";

    expect(findSequenceFragment(withElse, altId)?.branches?.[0]?.id).toBe(branchId);
    const moved = moveSequenceItem(withElse, {
      itemId: "message_2",
      target: { parentId: altId, sectionId: branchId },
    });
    const outer = wrapSequenceItemsInFragment(moved, {
      itemIds: ["message_1", "message_2"],
      kind: "loop",
    });

    expect(toBody(outer).slice(0, 7)).toEqual([
      "  loop 繰り返し条件",
      "    alt 条件",
      "      →一",
      "    else その他",
      "      →二",
      "    end",
      "  end",
    ]);
  });
});

describe("moveSequenceItem", () => {
  const loop = wrapSequenceItemsInFragment(diagram, { itemIds: ["message_2"], kind: "loop" });
  const loopId = newFragmentId(diagram, loop);

  it("moves a message into and out of a frame", () => {
    const into = moveSequenceItem(loop, {
      itemId: "message_4",
      target: { beforeItemId: "message_2", parentId: loopId },
    });
    const out = moveSequenceItem(into, { itemId: "message_2", target: {} });

    expect(toBody(into).slice(1, 5)).toEqual([
      "  loop 繰り返し条件",
      "    →四",
      "    →二",
      "  end",
    ]);
    expect(toBody(out)).toEqual([
      "  →一",
      "  loop 繰り返し条件",
      "    →四",
      "  end",
      "  →三",
      "  →二",
    ]);
  });

  it("does not move a frame into itself", () => {
    expect(moveSequenceItem(loop, { itemId: loopId, target: { parentId: loopId } })).toBe(loop);
  });
});

describe("frame editing", () => {
  const alt = addSequenceFragmentBranch(
    wrapSequenceItemsInFragment(diagram, { itemIds: ["message_2"], kind: "alt" }),
    { fragmentId: "extension_1" },
  );
  const withElseMessage = moveSequenceItem(alt, {
    itemId: "message_3",
    target: { parentId: "extension_1", sectionId: "branch_1" },
  });

  it("removes a branch and keeps its messages in the branch above", () => {
    const removed = removeSequenceFragmentBranch(withElseMessage, {
      branchId: "branch_1",
      fragmentId: "extension_1",
    });

    expect(toBody(removed).slice(1, 5)).toEqual(["  alt 条件", "    →二", "    →三", "  end"]);
  });

  it("merges branches when the kind cannot have them", () => {
    const loop = changeSequenceFragmentKind(withElseMessage, {
      fragmentId: "extension_1",
      kind: "loop",
    });

    expect(toBody(loop).slice(1, 5)).toEqual(["  loop 条件", "    →二", "    →三", "  end"]);
  });

  it("unwraps a frame and keeps its contents, or removes it with its contents", () => {
    expect(toBody(unwrapSequenceFragment(withElseMessage, { fragmentId: "extension_1" }))).toEqual(
      toBody(diagram),
    );
    expect(toBody(removeSequenceFragment(withElseMessage, { fragmentId: "extension_1" }))).toEqual([
      "  →一",
      "  →四",
    ]);
  });

  it("returns the same diagram when there is no frame to unwrap or remove", () => {
    expect(unwrapSequenceFragment(alt, { fragmentId: "extension_9" })).toBe(alt);
    expect(unwrapSequenceFragment(alt, { fragmentId: "message_2" })).toBe(alt);
    expect(removeSequenceFragment(alt, { fragmentId: "extension_9" })).toBe(alt);
  });
});
