import {
  reuseElement,
  toMatchedId,
  type DiagramFileFormat,
  type RebuildInput,
} from "./diagram-file-format";
import { isSequenceFragment, toSequenceExtensionParticipantIds } from "./sequence-extension";
import { toContainerHeaderLines, toNoteLine } from "./sequence-extension-mermaid";
import { normalizeSequenceDiagram } from "./sequence-fragment-placement";
import { toMessageLine, toParticipantDeclaration } from "./sequence-mermaid";
import { toSequenceTextId } from "./sequence-mermaid-text";
import type {
  SequenceDiagram,
  SequenceExtension,
  SequenceFragmentBranch,
  SequenceFragmentMembership,
} from "./types";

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
      ...messages
        .toSorted((left, right) => left.order - right.order)
        .map((message) => ({
          group: `message ${message.fromParticipantId} ${message.toParticipantId}`,
          id: message.id,
          label: message.label,
          sourceId: message.fromParticipantId,
          targetId: message.toParticipantId,
          text: toMessageLine(message),
        })),
      ...(extensions ?? [])
        .toSorted((left, right) => left.order - right.order)
        .map((extension) => ({
          group:
            extension.kind === "note"
              ? `note ${toSequenceTextId(extension.participantId)}`
              : extension.kind,
          id: extension.id,
          label: extension.label,
          sourceId: extension.participantId,
          targetId: toSequenceExtensionParticipantIds(extension).at(-1) ?? extension.participantId,
          text:
            extension.kind === "note"
              ? toNoteLine(extension)
              : toContainerHeaderLines(extension).join("\n"),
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
  const participantId = toMatchedId(extension.participantId, boxes);
  if (reused.kind === "activation" || extension.kind === "activation") {
    return { ...reused, participantId };
  }
  return {
    ...reused,
    participantId,
    secondParticipantId:
      extension.secondParticipantId === undefined
        ? undefined
        : toMatchedId(extension.secondParticipantId, boxes),
  };
}

function toBranches(extension: SequenceExtension): readonly SequenceFragmentBranch[] {
  return isSequenceFragment(extension) ? (extension.branches ?? []) : [];
}

/** 読み込んだ枠の区切りの ID から、引き継いだ枠の区切りの ID への対応。 */
function toSectionIds(
  imported: readonly SequenceExtension[],
  rebuilt: readonly SequenceExtension[],
): ReadonlyMap<string, string> {
  return new Map(
    imported.flatMap((extension, index) => {
      const rebuiltBranches = toBranches(rebuilt[index]);
      return toBranches(extension).map(
        (branch, position) =>
          [`${extension.id} ${branch.id}`, rebuiltBranches[position]?.id ?? branch.id] as const,
      );
    }),
  );
}
