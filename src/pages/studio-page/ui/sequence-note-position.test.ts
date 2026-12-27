import { assert, constantFrom, integer, property, record } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { byOrder } from "../../../shared/lib/ordered-items";
import {
  addSequenceExtension,
  addSequenceParticipant,
  findSequenceNote,
  placeSequenceNote,
  type SequenceDiagram,
  sequenceDiagramTemplate,
  toSequenceNotePosition,
} from "../../../entities/sequence-diagram";
import { createSequenceCanvasMetrics } from "./sequence-canvas-layout";
import { createSequenceTimelineLayout } from "./sequence-canvas-timeline";
import {
  toNotePositionAt,
  toResizedNotePosition,
  toSwitchedNotePosition,
} from "./sequence-note-position";

function createDiagram(participantCount: number): SequenceDiagram {
  let diagram: SequenceDiagram = sequenceDiagramTemplate;

  while (diagram.participants.length < participantCount) {
    diagram = addSequenceParticipant(diagram);
  }

  return addSequenceExtension(diagram, { kind: "note" });
}

function toContext(diagram: SequenceDiagram) {
  const participants = diagram.participants.toSorted(byOrder);
  const metrics = createSequenceCanvasMetrics({
    extensions: diagram.extensions ?? [],
    messages: diagram.messages,
    participants,
    timelineLayout: createSequenceTimelineLayout(diagram),
  });
  const note = findSequenceNote(diagram, "extension_1");

  if (note === undefined) {
    throw new Error("The note was not found.");
  }

  return { metrics, note, participants };
}

function lifelineX(context: ReturnType<typeof toContext>, index: number): number {
  return context.metrics.participantX[index] ?? 0;
}

/** 参加者3〜5人の図に、ノートを1つ、いろいろな場所に置く。 */
const placedNoteArbitrary = record({
  count: integer({ max: 5, min: 3 }),
  first: integer({ max: 4, min: 0 }),
  placement: constantFrom("left-of", "over", "right-of"),
  second: integer({ max: 4, min: 0 }),
}).map((input) => {
  const diagram = createDiagram(input.count);
  const id = (index: number) => `participant_${String((index % input.count) + 1)}`;

  return placeSequenceNote(diagram, {
    noteId: "extension_1",
    notePlacement: input.placement,
    participantId: id(input.first),
    secondParticipantId: id(input.second),
  });
});

describe("toNotePositionAt", () => {
  it("keeps the current place while the note has not moved sideways", () => {
    assert(
      property(placedNoteArbitrary, (diagram) => {
        const context = toContext(diagram);
        const box = context.metrics.noteBoxById.get("extension_1");

        expect(box).toBeDefined();
        expect(toNotePositionAt({ ...context, centerX: box!.x + box!.width / 2 })).toEqual(
          toSequenceNotePosition(context.note),
        );
      }),
    );
  });

  it("puts a note over, left of or right of the lifeline it is dropped near", () => {
    const context = toContext(createDiagram(4));
    // 2人にまたがるノートは、人数を保ったまま、中心に近い2人の上へずらす。
    const x = (lifelineX(context, 2) + lifelineX(context, 3)) / 2;

    expect(toNotePositionAt({ ...context, centerX: x })).toEqual({
      notePlacement: "over",
      participantId: "participant_3",
      secondParticipantId: "participant_4",
    });

    const single = toContext(
      placeSequenceNote(createDiagram(4), {
        noteId: "extension_1",
        notePlacement: "over",
        participantId: "participant_1",
      }),
    );

    expect(toNotePositionAt({ ...single, centerX: lifelineX(single, 3) })).toEqual({
      notePlacement: "over",
      participantId: "participant_4",
    });
    expect(toNotePositionAt({ ...single, centerX: lifelineX(single, 2) - 70 })).toEqual({
      notePlacement: "left-of",
      participantId: "participant_3",
    });
    expect(toNotePositionAt({ ...single, centerX: lifelineX(single, 2) + 70 })).toEqual({
      notePlacement: "right-of",
      participantId: "participant_3",
    });
  });
});

describe("toResizedNotePosition", () => {
  it("stretches a note to the lifeline its edge is dropped near", () => {
    const context = toContext(createDiagram(5));

    expect(
      toResizedNotePosition({ ...context, edge: "right", x: lifelineX(context, 4) - 20 }),
    ).toEqual({
      notePlacement: "over",
      participantId: "participant_1",
      secondParticipantId: "participant_5",
    });
    expect(toResizedNotePosition({ ...context, edge: "left", x: lifelineX(context, 3) })).toEqual({
      notePlacement: "over",
      participantId: "participant_2",
    });
  });
});

describe("toSwitchedNotePosition", () => {
  it("uses the leftmost or rightmost participant of a spanning note", () => {
    const { note, participants } = toContext(createDiagram(3));

    expect(toSwitchedNotePosition(note, participants, "left-of")).toEqual({
      notePlacement: "left-of",
      participantId: "participant_1",
    });
    expect(toSwitchedNotePosition(note, participants, "right-of")).toEqual({
      notePlacement: "right-of",
      participantId: "participant_2",
    });
  });
});
