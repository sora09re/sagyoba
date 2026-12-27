import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "../../../shared/lib/available-id";
import { byOrder, getNextOrder, swapAdjacentOrder } from "../../../shared/lib/ordered-items";
import { isSequenceFragment, toSequenceExtensionParticipantIds } from "./sequence-extension";
import { moveSequenceItemWithinSection } from "./sequence-fragment-editing";
import { normalizeSequenceDiagram } from "./sequence-fragment-placement";
import type {
  SequenceArrowType,
  SequenceDiagram,
  SequenceExtension,
  SequenceParticipantKind,
} from "./sequence-diagram-types";

export function addSequenceParticipant(diagram: SequenceDiagram): SequenceDiagram {
  const id = createAvailableId(
    "participant",
    diagram.participants.map((participant) => participant.id),
  );
  const order = getNextOrder(diagram.participants);

  return {
    ...diagram,
    participants: [
      ...diagram.participants,
      {
        id,
        kind: "participant",
        label: t("参加者 {0}", order),
        order,
      },
    ],
  };
}

export function renameSequenceParticipant(
  diagram: SequenceDiagram,
  input: { readonly label: string; readonly participantId: string },
): SequenceDiagram {
  return {
    ...diagram,
    participants: diagram.participants.map((participant) =>
      participant.id === input.participantId ? { ...participant, label: input.label } : participant,
    ),
  };
}

export function removeSequenceParticipant(
  diagram: SequenceDiagram,
  input: { readonly participantId: string },
): SequenceDiagram {
  if (diagram.participants.length <= 2) {
    return diagram;
  }

  const remaining = diagram.participants
    .filter((participant) => participant.id !== input.participantId)
    .toSorted(byOrder);
  const fallbackId = remaining[0]?.id ?? "";
  const replace = (participantId: string | undefined) =>
    participantId === input.participantId ? fallbackId : participantId;

  // 枠は中身を持つので消さずに、端の参加者だけを付け替える。中身の位置は normalize で保つ。
  return normalizeSequenceDiagram({
    ...diagram,
    extensions: diagram.extensions?.flatMap((extension): readonly SequenceExtension[] => {
      if (isSequenceFragment(extension)) {
        return [
          {
            ...extension,
            participantId: replace(extension.participantId) ?? fallbackId,
            secondParticipantId: replace(extension.secondParticipantId),
          },
        ];
      }

      return toSequenceExtensionParticipantIds(extension).includes(input.participantId)
        ? []
        : [extension];
    }),
    messages: diagram.messages.filter(
      (message) =>
        message.fromParticipantId !== input.participantId &&
        message.toParticipantId !== input.participantId,
    ),
    participants: diagram.participants.filter(
      (participant) => participant.id !== input.participantId,
    ),
  });
}

export function moveSequenceParticipant(
  diagram: SequenceDiagram,
  input: { readonly direction: "left" | "right"; readonly participantId: string },
): SequenceDiagram {
  const participants = swapAdjacentOrder(
    diagram.participants,
    input.participantId,
    input.direction === "left" ? -1 : 1,
  );

  return participants === diagram.participants ? diagram : { ...diagram, participants };
}

export function changeSequenceParticipantKind(
  diagram: SequenceDiagram,
  input: { readonly kind: SequenceParticipantKind; readonly participantId: string },
): SequenceDiagram {
  return {
    ...diagram,
    participants: diagram.participants.map((participant) =>
      participant.id === input.participantId ? { ...participant, kind: input.kind } : participant,
    ),
  };
}

export function changeSequenceNumbersVisibility(
  diagram: SequenceDiagram,
  input: { readonly showSequenceNumbers: boolean },
): SequenceDiagram {
  return {
    ...diagram,
    showSequenceNumbers: input.showSequenceNumbers,
  };
}

export function updateSequenceMessage(
  diagram: SequenceDiagram,
  input: {
    readonly fromParticipantId: string;
    readonly label: string;
    readonly messageId: string;
    readonly toParticipantId: string;
    readonly type: SequenceArrowType;
  },
): SequenceDiagram {
  return {
    ...diagram,
    messages: diagram.messages.map((message) =>
      message.id === input.messageId
        ? {
            ...message,
            fromParticipantId: input.fromParticipantId,
            label: input.label,
            toParticipantId: input.toParticipantId,
            type: input.type,
          }
        : message,
    ),
  };
}

export function removeSequenceMessage(
  diagram: SequenceDiagram,
  input: { readonly messageId: string },
): SequenceDiagram {
  return {
    ...diagram,
    messages: diagram.messages.filter((message) => message.id !== input.messageId),
  };
}

export function moveSequenceMessage(
  diagram: SequenceDiagram,
  input: { readonly direction: "down" | "up"; readonly messageId: string },
): SequenceDiagram {
  return moveSequenceItemWithinSection(diagram, {
    direction: input.direction,
    itemId: input.messageId,
  });
}
