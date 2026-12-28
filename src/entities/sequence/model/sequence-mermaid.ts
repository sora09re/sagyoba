import { resolveSequenceArrowType } from "./sequence-arrow-types";
import { toSequenceTreeLines } from "./sequence-extension-mermaid";
import { toSequenceTree } from "./sequence-fragment-tree";
import { resolveSequenceParticipantKind } from "./sequence-participant-kinds";
import { escapeSequenceText, toSequenceTextId } from "./sequence-mermaid-text";
import type { SequenceDiagram } from "./sequence-diagram-types";
import { byOrder } from "../../../shared/lib/ordered-items";

export function generateSequenceMermaid(diagram: SequenceDiagram): string {
  const participants = diagram.participants.toSorted(byOrder);

  return [
    "sequenceDiagram",
    ...(diagram.showSequenceNumbers === true ? ["  autonumber"] : []),
    ...participants.map((participant) => toParticipantDeclaration(participant)),
    ...toSequenceTreeLines(toSequenceTree(diagram), toMessageLine),
  ].join("\n");
}

export function toParticipantDeclaration(
  participant: SequenceDiagram["participants"][number],
): string {
  const kind = resolveSequenceParticipantKind(participant.kind);
  const id = toSequenceTextId(participant.id);
  const config = kind.mermaidType === undefined ? "" : `@{ "type": "${kind.mermaidType}" }`;

  return `  ${kind.mermaidKeyword} ${id}${config} as ${escapeSequenceText(participant.label)}`;
}

export function toMessageLine(message: SequenceDiagram["messages"][number]): string {
  const from = toSequenceTextId(message.fromParticipantId);
  const to = toSequenceTextId(message.toParticipantId);

  return `${from}${resolveSequenceArrowType(message.type).mermaidOperator}${to}: ${escapeSequenceText(message.label)}`;
}
