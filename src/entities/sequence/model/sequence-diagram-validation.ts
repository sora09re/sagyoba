import { isSequenceArrowType } from "./sequence-arrow-types";
import { toSequenceExtensionParticipantIds } from "./sequence-extension";
import { isSequenceParticipantKind } from "./sequence-participant-kinds";
import type { SequenceDiagram, SequenceExtension } from "./sequence-diagram-types";

export function isSequenceDiagram(value: unknown): value is SequenceDiagram {
  if (!isObjectRecord(value) || !hasSequenceDiagramScalars(value)) {
    return false;
  }

  return hasSequenceDiagramCollections(value);
}

function hasSequenceDiagramScalars(value: Record<string, unknown>): boolean {
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    value.type === "sequence" &&
    (value.showSequenceNumbers === undefined || typeof value.showSequenceNumbers === "boolean") &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

function hasSequenceDiagramCollections(value: Record<string, unknown>): boolean {
  if (
    !Array.isArray(value.participants) ||
    !Array.isArray(value.messages) ||
    !isSequenceExtensions(value.extensions) ||
    !value.participants.every((participant) => isSequenceParticipant(participant)) ||
    !value.messages.every((message) => isSequenceMessage(message))
  ) {
    return false;
  }

  return hasValidSequenceReferences(value.participants, value.messages, value.extensions ?? []);
}

function isSequenceParticipant(value: unknown): value is SequenceDiagram["participants"][number] {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    (value.kind === undefined || isSequenceParticipantKind(value.kind)) &&
    typeof value.label === "string" &&
    typeof value.order === "number"
  );
}

function isSequenceMessage(value: unknown): value is SequenceDiagram["messages"][number] {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.fromParticipantId === "string" &&
    typeof value.label === "string" &&
    typeof value.order === "number" &&
    typeof value.toParticipantId === "string" &&
    isSequenceArrowType(value.type) &&
    hasMembershipFields(value)
  );
}

function isSequenceExtensions(value: unknown): value is readonly SequenceExtension[] {
  if (value === undefined) {
    return true;
  }

  return Array.isArray(value) && value.every((extension) => isSequenceExtension(extension));
}

function isSequenceExtension(value: unknown): value is SequenceExtension {
  if (!isObjectRecord(value)) {
    return false;
  }

  return hasSequenceExtensionScalars(value) && hasSequenceExtensionOptions(value);
}

function hasSequenceExtensionScalars(value: Record<string, unknown>): boolean {
  return (
    typeof value.id === "string" &&
    isSequenceExtensionKind(value.kind) &&
    typeof value.order === "number" &&
    typeof value.label === "string" &&
    typeof value.participantId === "string"
  );
}

function hasSequenceExtensionOptions(value: Record<string, unknown>): boolean {
  return (
    isOptionalString(value.secondParticipantId) &&
    isOptionalNotePlacement(value.notePlacement) &&
    isOptionalBranches(value.branches) &&
    hasMembershipFields(value)
  );
}

function hasMembershipFields(value: Record<string, unknown>): boolean {
  return isOptionalString(value.parentId) && isOptionalString(value.sectionId);
}

function isOptionalBranches(value: unknown): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.every(
        (branch) =>
          isObjectRecord(branch) &&
          typeof branch.id === "string" &&
          typeof branch.label === "string",
      ))
  );
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isOptionalNotePlacement(value: unknown): boolean {
  return value === undefined || isSequenceNotePlacement(value);
}

function hasValidSequenceReferences(
  participants: readonly SequenceDiagram["participants"][number][],
  messages: readonly SequenceDiagram["messages"][number][],
  extensions: readonly SequenceExtension[],
): boolean {
  const participantIds = participants.map((participant) => participant.id);
  const participantIdSet = new Set(participantIds);

  return (
    hasUniqueValues(participantIds) &&
    hasUniqueValues(messages.map((message) => message.id)) &&
    hasUniqueValues(extensions.map((extension) => extension.id)) &&
    messages.every(
      (message) =>
        participantIdSet.has(message.fromParticipantId) &&
        participantIdSet.has(message.toParticipantId),
    ) &&
    extensions.every((extension) =>
      toSequenceExtensionParticipantIds(extension).every((id) => participantIdSet.has(id)),
    )
  );
}

function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSequenceExtensionKind(value: unknown): boolean {
  return (
    value === "activation" ||
    value === "alt" ||
    value === "break" ||
    value === "critical" ||
    value === "loop" ||
    value === "note" ||
    value === "opt" ||
    value === "parallel"
  );
}

function isSequenceNotePlacement(value: unknown): boolean {
  return value === "left-of" || value === "over" || value === "right-of";
}
