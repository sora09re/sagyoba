import { describe, expect, it } from "vite-plus/test";
import type { SequenceDiagram } from "./sequence-diagram-types";
import { byOrder } from "../../../shared/lib/ordered-items";
import {
  moveSequenceMessage,
  moveSequenceParticipant,
  removeSequenceParticipant,
} from "./sequence-diagram";
import { addSequenceExtension } from "./sequence-diagram-extension";

const baseDiagram = {
  createdAt: "2026-01-01T00:00:00.000Z",
  id: "sequence",
  messages: [
    {
      fromParticipantId: "participant_1",
      id: "message_1",
      label: "First",
      order: 1,
      toParticipantId: "participant_2",
      type: "sync",
    },
    {
      fromParticipantId: "participant_2",
      id: "message_2",
      label: "Second",
      order: 2,
      toParticipantId: "participant_3",
      type: "async",
    },
  ],
  participants: [
    { id: "participant_1", label: "A", order: 1 },
    { id: "participant_2", label: "B", order: 2 },
    { id: "participant_3", label: "C", order: 3 },
  ],
  title: "Sequence",
  type: "sequence",
  updatedAt: "2026-01-01T00:00:00.000Z",
} as const satisfies SequenceDiagram;

describe("sequence diagram editing", () => {
  it("moves a participant horizontally", () => {
    const diagram = moveSequenceParticipant(baseDiagram, {
      direction: "right",
      participantId: "participant_1",
    });

    expect(diagram.participants.toSorted(byOrder)).toMatchObject([
      { id: "participant_2" },
      { id: "participant_1" },
      { id: "participant_3" },
    ]);
  });

  it("does not move a participant beyond the edge", () => {
    expect(
      moveSequenceParticipant(baseDiagram, {
        direction: "left",
        participantId: "participant_1",
      }),
    ).toBe(baseDiagram);
  });

  it("moves a message vertically", () => {
    const diagram = moveSequenceMessage(baseDiagram, {
      direction: "down",
      messageId: "message_1",
    });

    expect(diagram.messages.toSorted(byOrder)).toMatchObject([
      { id: "message_2" },
      { id: "message_1" },
    ]);
  });

  it("does not move a message beyond the edge", () => {
    expect(
      moveSequenceMessage(baseDiagram, {
        direction: "up",
        messageId: "message_1",
      }),
    ).toBe(baseDiagram);
  });

  it("keeps the activations of the other participants when one is removed", () => {
    const activated = ["participant_2", "participant_3"].reduce<SequenceDiagram>(
      (diagram, participantId) =>
        addSequenceExtension(diagram, { kind: "activation", participantId }),
      baseDiagram,
    );
    const removed = removeSequenceParticipant(activated, { participantId: "participant_2" });

    expect(removed.extensions?.map((extension) => extension.participantId)).toEqual([
      "participant_3",
    ]);
  });
});
