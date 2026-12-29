import {
  array as arrayOf,
  assert,
  asyncProperty,
  constantFrom,
  integer,
  oneof,
  record,
  type Arbitrary,
} from "fast-check";
import { expect, it } from "vite-plus/test";
import { addSequenceParticipant, moveSequenceParticipant } from "./sequence-diagram";
import { addSequenceExtension } from "./sequence-diagram-extension";
import {
  type SequenceEdit,
  sequenceFragmentEditArbitrary,
} from "./sequence-fragment-edit-arbitrary";
import { toSequenceTree } from "./sequence-fragment-tree";
import { parseSequenceEntries, toExpectedSequenceEntries } from "./sequence-mermaid-entries";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { placeSequenceNote } from "./sequence-note-placement";
import { sequenceDiagramTemplate } from "./sequence-template";
import { byOrder } from "../../../../shared/lib/diagram-core";
/**
 * 参加者が3〜5人の図で、ノートを各参加者の左・右・上、2人以上にまたがる上へ置き直したり、
 * 参加者を並べ替えたり、枠に出し入れしたりしたあと、Mermaid に書き出して mermaid のパーサーで読み直すと、
 * ノートの置き方と対象の参加者を含めて同じ並びに戻ることを確かめる。
 */

type SequenceDiagram = typeof sequenceDiagramTemplate;

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 30);
const index = integer({ max: 30, min: 0 });

function pick<T>(items: readonly T[], position: number): T | undefined {
  return items.length === 0 ? undefined : items[position % items.length];
}

function orderedParticipants(diagram: SequenceDiagram) {
  return diagram.participants.toSorted(byOrder);
}

function notesOf(diagram: SequenceDiagram) {
  return (diagram.extensions ?? []).filter((extension) => extension.kind === "note");
}

/** 参加者が3〜5人で、ノートが1つある図。 */
const startArbitrary: Arbitrary<SequenceDiagram> = integer({ max: 5, min: 3 }).map((count) => {
  let diagram = sequenceDiagramTemplate;

  while (diagram.participants.length < count) {
    diagram = addSequenceParticipant(diagram);
  }

  return addSequenceExtension(diagram, { kind: "note" });
});

/** キャンバスでのノートの置き直し（横のドラッグ・端のつまみ・左右上のボタン）と同じ変更。 */
const placeNote = record({
  first: index,
  note: index,
  placement: constantFrom("left-of", "over", "right-of"),
  second: index,
  slot: integer({ max: 30, min: -1 }),
}).map((input): SequenceEdit => (diagram) => {
  const participants = orderedParticipants(diagram);
  const note = pick(notesOf(diagram), input.note);
  const first = pick(participants, input.first);

  if (note === undefined || first === undefined) {
    return diagram;
  }

  return placeSequenceNote(diagram, {
    noteId: note.id,
    notePlacement: input.placement,
    participantId: first.id,
    secondParticipantId: pick(participants, input.second)?.id,
    // 上下も一緒に動かすときは、ほかのノートの前へ置く。
    target: input.slot < 0 ? undefined : { beforeItemId: pick(notesOf(diagram), input.slot)?.id },
  });
});

const moveParticipant = record({
  at: index,
  direction: constantFrom("left", "right"),
}).map(
  (input): SequenceEdit =>
    (diagram) =>
      moveSequenceParticipant(diagram, {
        direction: input.direction,
        participantId: pick(diagram.participants, input.at)?.id ?? "",
      }),
);

const editArbitrary = oneof(
  placeNote,
  placeNote,
  moveParticipant,
  constantFrom<SequenceEdit>((diagram) => addSequenceExtension(diagram, { kind: "note" })),
  sequenceFragmentEditArbitrary,
);

/** 左・右に置くノートは2人目を持たず、2人にまたがるノートは左の参加者が1人目になる。 */
function toInvalidNotes(diagram: SequenceDiagram): readonly string[] {
  const orderById = new Map(
    diagram.participants.map((participant) => [participant.id, participant.order]),
  );

  return notesOf(diagram).flatMap((note) => {
    if (note.notePlacement !== "over" && note.secondParticipantId !== undefined) {
      return [`${note.id} has a second participant on the side`];
    }

    return orderById.has(note.participantId) ? [] : [`${note.id} points to a missing participant`];
  });
}

it("reads back the place of every note after random edits with 3 to 5 participants", async () => {
  await assert(
    asyncProperty(
      startArbitrary,
      arrayOf(editArbitrary, { maxLength: 16 }),
      async (start, edits) => {
        const diagram = edits.reduce((current, edit) => edit(current), start);

        expect(await parseSequenceEntries(generateSequenceMermaid(diagram))).toEqual(
          toExpectedSequenceEntries(toSequenceTree(diagram)),
        );
        expect(toInvalidNotes(diagram)).toEqual([]);
      },
    ),
    { endOnFailure: true, numRuns },
  );
}, 300_000);

it("compares the note placement, not only the participants", async () => {
  const start = addSequenceExtension(
    addSequenceParticipant(addSequenceParticipant(sequenceDiagramTemplate)),
    { kind: "note" },
  );
  const placed = [
    placeSequenceNote(start, {
      noteId: "extension_1",
      notePlacement: "left-of",
      participantId: "participant_3",
    }),
    placeSequenceNote(start, {
      noteId: "extension_1",
      notePlacement: "over",
      participantId: "participant_4",
      secondParticipantId: "participant_2",
    }),
  ];
  const parsed = await Promise.all(
    placed.map(async (diagram) =>
      (await parseSequenceEntries(generateSequenceMermaid(diagram))).at(-1),
    ),
  );

  expect(parsed).toEqual([
    ["participant_3", "participant_3", "補足", "left-of"],
    ["participant_2", "participant_4", "補足", "over"],
  ]);
});
