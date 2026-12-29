import {
  isSequenceParticipantKind,
  sequenceParticipantKinds,
  type SequenceParticipantKind,
} from "../../../../entities/flowchart";

export const participantKindOptions = sequenceParticipantKinds.map((kind) => ({
  label: kind.label,
  value: kind.id,
}));

export function toSequenceParticipantKind(
  value: string | null,
): SequenceParticipantKind | undefined {
  return isSequenceParticipantKind(value) ? value : undefined;
}
