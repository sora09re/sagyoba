import { SplitSquareVertical, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { byOrder } from "../../../../shared/lib/diagram-core";
import {
  findSequenceFragment,
  findSequenceNote,
  isSequenceParticipantKind,
  resolveSequenceFragmentKind,
  resolveSequenceParticipantKind,
  sequenceArrowTypes,
  type SequenceDiagram,
  type SequenceFragment,
  sequenceFragmentKinds,
  sequenceParticipantKinds,
  toSequenceArrowType,
  toSequenceFragmentKind,
} from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { addBranchAndEdit, type SequenceCanvasActions } from "./sequence-canvas-actions";
import type { SequenceCanvasSelection } from "./sequence-message-types";
import { notePlacementButtons, placeNoteAt } from "./sequence-note-placements";

export type PhoneKindChoice = {
  readonly label: string;
  readonly onChange: (id: string) => void;
  readonly options: readonly { readonly id: string; readonly label: string }[];
  readonly value: string;
};

/** 選んだものの種類（参加者の形、矢印、枠）の選択肢。ノートには種類がない。 */
export function toPhoneKindChoice(
  diagram: SequenceDiagram,
  { id, kind }: SequenceCanvasSelection,
  actions: SequenceCanvasActions,
): PhoneKindChoice | undefined {
  if (kind === "participant") {
    const participant = diagram.participants.find((candidate) => candidate.id === id);

    return {
      label: t("参加者の種類"),
      onChange: (next) => {
        if (isSequenceParticipantKind(next)) actions.onChangeParticipantKind(id, next);
      },
      options: sequenceParticipantKinds,
      value: resolveSequenceParticipantKind(participant?.kind).id,
    };
  }

  if (kind === "fragment") {
    return {
      label: t("枠の種類"),
      onChange: (next) => {
        const fragmentKind = toSequenceFragmentKind(next);
        if (fragmentKind !== undefined) actions.onChangeFragmentKind(id, fragmentKind);
      },
      options: sequenceFragmentKinds,
      value: findSequenceFragment(diagram, id)?.kind ?? "",
    };
  }

  const message = diagram.messages.find((candidate) => candidate.id === id);

  return kind === "note" || message === undefined
    ? undefined
    : {
        label: t("矢印の種類"),
        onChange: (next) => {
          const type = toSequenceArrowType(next);
          if (type !== undefined) actions.onChangeMessage(id, { ...message, type });
        },
        options: sequenceArrowTypes,
        value: message.type,
      };
}

type PhoneMenuItem = {
  readonly icon: ReactNode;
  readonly label: string;
  readonly onClick: () => void;
};

export function toParticipantMoveEdges(
  diagram: SequenceDiagram,
  participantId: string,
): { readonly isFirst: boolean; readonly isLast: boolean } {
  const ordered = diagram.participants.toSorted(byOrder);
  return {
    isFirst: ordered[0]?.id === participantId,
    isLast: ordered.at(-1)?.id === participantId,
  };
}

/** ノートの置き方と、枠の区切り・中身の削除。 */
export function toPhoneExtraItems({
  actions,
  diagram,
  onStartEditing,
  selection,
}: {
  readonly actions: SequenceCanvasActions;
  readonly diagram: SequenceDiagram;
  readonly onStartEditing: (selection: SequenceCanvasSelection) => void;
  readonly selection: SequenceCanvasSelection;
}): readonly PhoneMenuItem[] {
  const note = findSequenceNote(diagram, selection.id);

  if (note !== undefined) {
    const participants = diagram.participants.toSorted(byOrder);

    return notePlacementButtons
      .filter((button) => button.placement !== (note.notePlacement ?? "over"))
      .map((button) => ({
        icon: button.icon,
        label: button.label,
        onClick: () => {
          placeNoteAt({ actions, note, participants, placement: button.placement });
        },
      }));
  }

  const fragment = findSequenceFragment(diagram, selection.id);

  return fragment === undefined ? [] : toFragmentItems(fragment, actions, onStartEditing);
}

function toFragmentItems(
  fragment: SequenceFragment,
  actions: SequenceCanvasActions,
  onStartEditing: (selection: SequenceCanvasSelection) => void,
): readonly PhoneMenuItem[] {
  const { branchKeyword } = resolveSequenceFragmentKind(fragment.kind);
  const remove = {
    icon: <Trash2 size={16} />,
    label: t("枠と中身を削除"),
    onClick: () => {
      actions.onRemoveFragment(fragment.id);
    },
  };

  return branchKeyword === undefined
    ? [remove]
    : [
        {
          icon: <SplitSquareVertical size={16} />,
          label: t("{0} の区切りを足す", branchKeyword),
          onClick: () => void addBranchAndEdit(fragment, actions, onStartEditing),
        },
        remove,
      ];
}
