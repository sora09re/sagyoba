import {
  reuseElement,
  toMatchedId,
  type DiagramFileFormat,
  type RebuildInput,
} from "./diagram-file-format";
import { toFragmentHeaderLines, toNoteLine } from "./sequence-extension-mermaid";
import { isSequenceContainerKind } from "./sequence-fragment-kinds";
import { normalizeSequenceDiagram } from "./sequence-fragment-placement";
import { toMessageLine, toParticipantDeclaration } from "./sequence-mermaid";
import { toSequenceTextId } from "./sequence-mermaid-text";
import type { SequenceDiagram, SequenceExtension, SequenceFragmentMembership } from "./types";
import { byOrder } from "./ordered-items";

export const sequenceDiagramFileFormat: DiagramFileFormat<SequenceDiagram> = {
  rebuild: (input) =>
    rebuildSequence({
      ...input,
      current: input.current === undefined ? undefined : normalizeSequenceDiagram(input.current),
    }),
  toBoxes: (diagram) =>
    diagram.participants.map((participant) => ({
      group: toSequenceTextId(participant.id),
      id: participant.id,
      label: participant.label,
      text: toParticipantDeclaration(participant),
    })),
  toLinks: (diagram) => {
    const { extensions, messages } = normalizeSequenceDiagram(diagram);
    return [
      ...messages.toSorted(byOrder).map((message) => ({
        group: `message ${message.fromParticipantId} ${message.toParticipantId}`,
        id: message.id,
        label: message.label,
        sourceId: message.fromParticipantId,
        targetId: message.toParticipantId,
        text: toMessageLine(message),
      })),
      ...(extensions ?? []).toSorted(byOrder).map((extension) => ({
        group: isSequenceContainerKind(extension.kind)
          ? extension.kind
          : `note ${toSequenceTextId(extension.participantId)}`,
        id: extension.id,
        label: extension.label,
        sourceId: extension.participantId,
        targetId: extension.secondParticipantId ?? extension.participantId,
        text: isSequenceContainerKind(extension.kind)
          ? toFragmentHeaderLines(extension).join("\n")
          : toNoteLine(extension),
      })),
    ];
  },
  withPositions: (diagram) => diagram,
};

function rebuildSequence(input: RebuildInput<SequenceDiagram>): SequenceDiagram {
  const { boxes, current, imported, links } = input;
  const participants = imported.participants.map((participant) =>
    reuseElement(participant, current?.participants, boxes, { order: participant.order }),
  );
  const participantIds = new Set(participants.map((participant) => participant.id));
  const importedExtensions = imported.extensions ?? [];
  const extensions = importedExtensions.map((extension) =>
    rebuildExtension(extension, input, participantIds),
  );
  const sectionIds = toSectionIds(importedExtensions, extensions);
  const toPlace = (item: SequenceFragmentMembership & { readonly order: number }) => ({
    order: item.order,
    parentId: item.parentId === undefined ? undefined : toMatchedId(item.parentId, links),
    sectionId: sectionIds.get(`${item.parentId} ${item.sectionId}`),
  });

  return {
    ...imported,
    extensions: extensions.map((extension, index) =>
      Object.assign({}, extension, toPlace(importedExtensions[index])),
    ),
    messages: imported.messages.map((message) =>
      reuseElement(message, current?.messages, links, {
        ...toPlace(message),
        fromParticipantId: toMatchedId(message.fromParticipantId, boxes),
        toParticipantId: toMatchedId(message.toParticipantId, boxes),
      }),
    ),
    participants,
  };
}

/** 枠の参加者はファイルに書かないので、今の図のものを使い、いなくなっていれば読み込んだものにする。 */
function rebuildExtension(
  extension: SequenceExtension,
  { boxes, current, links }: RebuildInput<SequenceDiagram>,
  participantIds: ReadonlySet<string>,
): SequenceExtension {
  const reused = reuseElement(extension, current?.extensions, links);
  if (links.get(extension.id)?.isSame === true && participantIds.has(reused.participantId)) {
    return reused;
  }
  return Object.assign({}, reused, {
    participantId: toMatchedId(extension.participantId, boxes),
    secondParticipantId:
      extension.secondParticipantId === undefined
        ? undefined
        : toMatchedId(extension.secondParticipantId, boxes),
  });
}

/** 読み込んだ枠の区切りの ID から、引き継いだ枠の区切りの ID への対応。 */
function toSectionIds(
  imported: readonly SequenceExtension[],
  rebuilt: readonly SequenceExtension[],
): ReadonlyMap<string, string> {
  return new Map(
    imported.flatMap((extension, index) =>
      (extension.branches ?? []).map(
        (branch, position) =>
          [
            `${extension.id} ${branch.id}`,
            rebuilt[index].branches?.[position]?.id ?? branch.id,
          ] as const,
      ),
    ),
  );
}
