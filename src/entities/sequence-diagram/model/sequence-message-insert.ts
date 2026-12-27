import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "../../../shared/lib/available-id";
import { byOrder, getNextOrder } from "../../../shared/lib/ordered-items";
import { toSequenceExtensionParticipantIds } from "./sequence-extension";
import { moveSequenceItem, type SequenceDropTarget } from "./sequence-fragment-editing";
import { normalizeSequenceDiagram } from "./sequence-fragment-placement";
import { findLocation, toMutableRoot } from "./sequence-fragment-structure";
import type { SequenceDiagram, SequenceExtension, SequenceMessage } from "./sequence-diagram-types";

/**
 * メッセージを足す。afterItemId があれば、同じ枠の区切りの中の、そのすぐ下に、同じ2人の間で足す。
 * なければ、左の2人の間で最後に足す。
 */
export function addSequenceMessage(
  diagram: SequenceDiagram,
  input: { readonly afterItemId?: string } = {},
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const ends = toEnds(base, input.afterItemId);

  return ends === undefined
    ? diagram
    : insertSequenceMessage(base, {
        ...ends,
        ...toSlotAfter(base, input.afterItemId),
        label: t("メッセージ {0}", base.messages.length + 1),
      });
}

function toEnds(
  diagram: SequenceDiagram,
  afterItemId: string | undefined,
): Pick<SequenceMessage, "fromParticipantId" | "toParticipantId"> | undefined {
  const message = diagram.messages.find((candidate) => candidate.id === afterItemId);

  if (message !== undefined) {
    return {
      fromParticipantId: message.fromParticipantId,
      toParticipantId: message.toParticipantId,
    };
  }

  return toExtensionEnds(
    diagram,
    diagram.extensions?.find((candidate) => candidate.id === afterItemId),
  );
}

function toExtensionEnds(
  diagram: SequenceDiagram,
  extension: SequenceExtension | undefined,
): Pick<SequenceMessage, "fromParticipantId" | "toParticipantId"> | undefined {
  const ordered = diagram.participants.toSorted(byOrder);
  const fromIndex = Math.max(
    0,
    ordered.findIndex((participant) => participant.id === extension?.participantId),
  );
  const from = ordered[fromIndex];
  const neighbor = ordered[fromIndex + 1] ?? ordered[fromIndex - 1] ?? from;
  const secondId = extension && toSequenceExtensionParticipantIds(extension)[1];
  const second = ordered.find(({ id }) => id === secondId && id !== from?.id);
  const to = second ?? neighbor;

  return from === undefined || to === undefined
    ? undefined
    : { fromParticipantId: from.id, toParticipantId: to.id };
}

/** すぐ下にあるものの前。区切りの最後なら、その区切りの終わり。 */
function toSlotAfter(diagram: SequenceDiagram, itemId: string | undefined): SequenceDropTarget {
  const location = itemId === undefined ? undefined : findLocation(toMutableRoot(diagram), itemId);
  const parent = location?.ancestors.at(-1);

  return {
    beforeItemId: location?.section.children[location.index + 1]?.id,
    parentId: parent?.id,
    sectionId: parent?.sectionId,
  };
}

/**
 * メッセージを差し込む。beforeItemId があれば、そのものと同じ枠の区切りの、その前に置く。
 * beforeItemId がなく parentId があれば、その枠の区切りの最後に置く。どちらもなければ最後に足す。
 */
export function insertSequenceMessage(
  diagram: SequenceDiagram,
  input: SequenceDropTarget & {
    readonly fromParticipantId: string;
    readonly label?: string;
    readonly toParticipantId: string;
  },
): SequenceDiagram {
  const participantIds = new Set(diagram.participants.map((participant) => participant.id));

  if (!participantIds.has(input.fromParticipantId) || !participantIds.has(input.toParticipantId)) {
    return diagram;
  }

  const base = normalizeSequenceDiagram(diagram);
  const message: SequenceMessage = {
    fromParticipantId: input.fromParticipantId,
    id: createAvailableId(
      "message",
      base.messages.map((candidate) => candidate.id),
    ),
    label: input.label ?? t("メッセージ"),
    order: getNextOrder([...base.messages, ...(base.extensions ?? [])]),
    toParticipantId: input.toParticipantId,
    type: "sync",
  };
  const appended = normalizeSequenceDiagram({ ...base, messages: [...base.messages, message] });
  const target = toTarget(base, input);

  return target === undefined
    ? appended
    : moveSequenceItem(appended, { itemId: message.id, target });
}

function toTarget(
  diagram: SequenceDiagram,
  input: SequenceDropTarget,
): SequenceDropTarget | undefined {
  if (input.beforeItemId !== undefined) {
    const before = [...diagram.messages, ...(diagram.extensions ?? [])].find(
      (item) => item.id === input.beforeItemId,
    );

    return before === undefined
      ? undefined
      : { beforeItemId: before.id, parentId: before.parentId, sectionId: before.sectionId };
  }

  return input.parentId === undefined ? undefined : input;
}
