import { describe, expect, it } from "vite-plus/test";
import { addSequenceParticipant } from "./sequence-diagram";
import { addSequenceExtension } from "./sequence-diagram-extension";
import { wrapSequenceItemsInFragment } from "./sequence-fragment-editing";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { placeSequenceNote } from "./sequence-note-placement";
import { sequenceDiagramTemplate } from "./sequence-template";
import type { SequenceDiagram } from "./sequence-diagram-types";

/** 参加者4人（participant_1〜4）と、participant_1・2 にまたがるノート（extension_1）。 */
function createDiagram(): SequenceDiagram {
  const withParticipants = addSequenceParticipant(addSequenceParticipant(sequenceDiagramTemplate));

  return addSequenceExtension(withParticipants, { kind: "note" });
}

function noteOf(diagram: SequenceDiagram) {
  return diagram.extensions?.find((extension) => extension.id === "extension_1");
}

describe("placeSequenceNote", () => {
  it("moves a note to the right of a participant that is not next to the first one", () => {
    const diagram = placeSequenceNote(createDiagram(), {
      noteId: "extension_1",
      notePlacement: "right-of",
      participantId: "participant_4",
    });

    expect(noteOf(diagram)).toMatchObject({
      notePlacement: "right-of",
      participantId: "participant_4",
    });
    expect(noteOf(diagram)).not.toHaveProperty("secondParticipantId");
    expect(generateSequenceMermaid(diagram)).toContain("Note right of participant_4: 補足");
  });

  it("puts the left participant first when a note spans participants given right to left", () => {
    const diagram = placeSequenceNote(createDiagram(), {
      noteId: "extension_1",
      notePlacement: "over",
      participantId: "participant_4",
      secondParticipantId: "participant_2",
    });

    expect(noteOf(diagram)).toMatchObject({
      participantId: "participant_2",
      secondParticipantId: "participant_4",
    });
    expect(generateSequenceMermaid(diagram)).toContain(
      "Note over participant_2,participant_4: 補足",
    );
  });

  it("drops the second participant when a note sits over one participant", () => {
    const diagram = placeSequenceNote(createDiagram(), {
      noteId: "extension_1",
      notePlacement: "over",
      participantId: "participant_3",
      secondParticipantId: "participant_3",
    });

    expect(noteOf(diagram)).not.toHaveProperty("secondParticipantId");
    expect(generateSequenceMermaid(diagram)).toContain("Note over participant_3,participant_3");
  });

  it("changes the place and moves the note into a frame in one edit", () => {
    const framed = wrapSequenceItemsInFragment(createDiagram(), {
      itemIds: ["message_1"],
      kind: "loop",
    });
    const diagram = placeSequenceNote(framed, {
      noteId: "extension_1",
      notePlacement: "left-of",
      participantId: "participant_3",
      target: { parentId: "extension_2" },
    });

    expect(noteOf(diagram)).toMatchObject({
      notePlacement: "left-of",
      parentId: "extension_2",
      participantId: "participant_3",
    });
  });

  it("ignores participants that are not in the diagram", () => {
    const diagram = createDiagram();

    expect(
      placeSequenceNote(diagram, {
        noteId: "extension_1",
        notePlacement: "left-of",
        participantId: "missing",
      }),
    ).toBe(diagram);
  });
});
