import {
  isSequenceParticipantKind,
  sequenceParticipantKinds,
} from "../model/sequence-participant-kinds";
import type { SequenceParticipantKind } from "../model/sequence-diagram-types";

export const participantKindOptions = sequenceParticipantKinds.map((kind) => ({
  label: kind.label,
  value: kind.id,
}));

export function toSequenceParticipantKind(
  value: string | null,
): SequenceParticipantKind | undefined {
  return isSequenceParticipantKind(value) ? value : undefined;
}
