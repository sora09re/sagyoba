import type {
  SequenceDiagram,
  SequenceExtension,
  SequenceFragment,
  SequenceNote,
} from "./sequence-diagram-types";

export function isSequenceFragment(extension: SequenceExtension): extension is SequenceFragment {
  return extension.kind !== "activation" && extension.kind !== "note";
}

export function findSequenceFragment(
  diagram: SequenceDiagram,
  fragmentId: string,
): SequenceFragment | undefined {
  return diagram.extensions
    ?.filter((extension) => isSequenceFragment(extension))
    .find((fragment) => fragment.id === fragmentId);
}

export function findSequenceNote(
  diagram: SequenceDiagram,
  noteId: string,
): SequenceNote | undefined {
  return diagram.extensions
    ?.filter((extension) => extension.kind === "note")
    .find((note) => note.id === noteId);
}

export function toSequenceExtensionParticipantIds(
  extension: SequenceExtension,
): readonly [string, ...string[]] {
  return extension.kind === "activation" || extension.secondParticipantId === undefined
    ? [extension.participantId]
    : [extension.participantId, extension.secondParticipantId];
}
