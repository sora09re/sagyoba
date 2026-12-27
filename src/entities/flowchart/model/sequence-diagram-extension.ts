import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "./diagram-element-id";
import { getNextOrder } from "./ordered-items";
import { unwrapSequenceFragment } from "./sequence-fragment-editing";
import { canHaveSequenceBranches, resolveSequenceFragmentKind } from "./sequence-fragment-kinds";
import { normalizeSequenceDiagram } from "./sequence-fragment-placement";
import { toSequenceFragmentBranches } from "./sequence-fragment-tree";
import type {
  SequenceDiagram,
  SequenceExtension,
  SequenceExtensionKind,
  SequenceFragment,
  SequenceFragmentBranch,
  SequenceNotePlacement,
} from "./types";

export type SequenceExtensionInput = {
  /** 編集の欄で選んだ、枠の中に入れるメッセージ。指定したときだけ、中身を入れ替える。 */
  readonly coveredMessageIds?: readonly string[];
  readonly label: string;
  readonly notePlacement?: SequenceNotePlacement;
  readonly participantId: string;
  /** 編集の欄で直す、最初の else・and・option の文字。 */
  readonly secondaryLabel?: string;
  readonly secondParticipantId?: string;
};

export function addSequenceExtension(
  diagram: SequenceDiagram,
  input: { readonly kind: SequenceExtensionKind; readonly participantId?: string | undefined },
): SequenceDiagram {
  const orderedParticipants = diagram.participants.toSorted(
    (left, right) => left.order - right.order,
  );
  const participant =
    orderedParticipants.find(({ id }) => id === input.participantId) ?? orderedParticipants[0];
  const secondParticipant = orderedParticipants[1] ?? orderedParticipants[0];

  if (participant === undefined || secondParticipant === undefined) {
    return diagram;
  }

  const base = normalizeSequenceDiagram(diagram);
  const currentExtensions = base.extensions ?? [];

  return {
    ...base,
    extensions: [
      ...currentExtensions,
      createSequenceExtension({
        existingIds: currentExtensions.map((candidate) => candidate.id),
        kind: input.kind,
        order: getNextOrder([...base.messages, ...currentExtensions]),
        participantId: participant.id,
        secondParticipantId: secondParticipant.id,
      }),
    ],
  };
}

export function updateSequenceExtension(
  diagram: SequenceDiagram,
  input: SequenceExtensionInput & { readonly extensionId: string },
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const extension = base.extensions?.find((candidate) => candidate.id === input.extensionId);

  if (extension === undefined) {
    return diagram;
  }

  const updated = toUpdatedExtension(extension, input);
  const withExtension = {
    ...base,
    extensions: (base.extensions ?? []).map((candidate) =>
      candidate.id === input.extensionId ? updated : candidate,
    ),
  };

  return normalizeSequenceDiagram(
    input.coveredMessageIds === undefined || extension.kind === "note"
      ? withExtension
      : withMemberMessages(withExtension, updated, input.coveredMessageIds),
  );
}

/** 枠や活性化を消す。中のものは消さずに、枠のあった場所に残す。 */
export function removeSequenceExtension(
  diagram: SequenceDiagram,
  input: { readonly extensionId: string },
): SequenceDiagram {
  const extension = diagram.extensions?.find((candidate) => candidate.id === input.extensionId);

  if (extension !== undefined && extension.kind !== "note") {
    return unwrapSequenceFragment(diagram, { fragmentId: input.extensionId });
  }

  return {
    ...diagram,
    extensions: (diagram.extensions ?? []).filter(
      (candidate) => candidate.id !== input.extensionId,
    ),
  };
}

/** 枠の文字（条件）を直す。 */
export function renameSequenceExtension(
  diagram: SequenceDiagram,
  input: { readonly extensionId: string; readonly label: string },
): SequenceDiagram {
  return {
    ...diagram,
    extensions: diagram.extensions?.map((extension) =>
      extension.id === input.extensionId ? { ...extension, label: input.label } : extension,
    ),
  };
}

/**
 * 編集の欄で選んだメッセージを、枠のすぐ下の中身にする。
 * 選ばれなくなったメッセージは、枠のすぐ後ろへ出す。
 * 足したばかりで空の枠は図の最後にあるので、メッセージの順が変わらないよう、先に最初のメッセージの所へ移す。
 */
function withMemberMessages(
  diagram: SequenceDiagram,
  extension: SequenceExtension,
  messageIds: readonly string[],
): SequenceDiagram {
  const selected = new Set(messageIds);
  let outsideIndex = 0;

  return {
    ...diagram,
    extensions: toPlacedExtensions(diagram, extension, selected),
    messages: diagram.messages.map((message) => {
      if (selected.has(message.id)) {
        return message.parentId === extension.id
          ? message
          : { ...message, parentId: extension.id, sectionId: undefined };
      }

      if (message.parentId !== extension.id) {
        return message;
      }

      outsideIndex += 1;

      return {
        ...message,
        order: extension.order + 0.5 + outsideIndex / 1000,
        parentId: extension.parentId,
        sectionId: extension.sectionId,
      };
    }),
  };
}

/** 中身のない枠を、選んだ最初のメッセージのすぐ前に置く。 */
function toPlacedExtensions(
  { extensions = [], messages }: SequenceDiagram,
  { id }: SequenceExtension,
  selected: ReadonlySet<string>,
): readonly SequenceExtension[] {
  const isEmpty = [...extensions, ...messages].every(({ parentId }) => parentId !== id);
  const first = messages
    .filter((message) => selected.has(message.id))
    .toSorted((left, right) => left.order - right.order)
    .at(0);

  return !isEmpty || first === undefined
    ? extensions
    : extensions.map((extension) =>
        extension.id === id
          ? {
              ...extension,
              order: first.order - 0.5,
              parentId: first.parentId,
              sectionId: first.sectionId,
            }
          : extension,
      );
}

function toUpdatedExtension(
  extension: SequenceExtension,
  input: SequenceExtensionInput,
): SequenceExtension {
  const { label, notePlacement, participantId, secondParticipantId } = input;

  if (extension.kind === "activation") {
    return { ...extension, label, participantId };
  }

  if (extension.kind === "note") {
    return { ...extension, label, notePlacement, participantId, secondParticipantId };
  }

  return {
    ...extension,
    branches: toUpdatedBranches(extension, input.secondaryLabel),
    label,
    participantId,
    secondParticipantId,
  };
}

function toUpdatedBranches(
  fragment: SequenceFragment,
  firstBranchLabel: string | undefined,
): SequenceFragment["branches"] {
  return firstBranchLabel === undefined || !canHaveSequenceBranches(fragment.kind)
    ? fragment.branches
    : withFirstBranchLabel(toSequenceFragmentBranches(fragment), firstBranchLabel);
}

/** 編集の欄で直した最初の区切りの文字を入れる。区切りがなければ1つ作る。 */
function withFirstBranchLabel(
  branches: readonly SequenceFragmentBranch[],
  label: string,
): readonly SequenceFragmentBranch[] {
  const [first, ...rest] = branches;

  return [{ id: first?.id ?? "branch_1", label }, ...rest];
}

function createSequenceExtension({
  existingIds,
  kind,
  order,
  participantId,
  secondParticipantId,
}: {
  readonly existingIds: readonly string[];
  readonly kind: SequenceExtensionKind;
  readonly order: number;
  readonly participantId: string;
  readonly secondParticipantId: string;
}): SequenceExtension {
  const base = { id: createAvailableId("extension", existingIds), order, participantId };

  if (kind === "activation") {
    return { ...base, kind, label: t("処理中") };
  }

  if (kind === "note") {
    return { ...base, kind, label: t("補足"), notePlacement: "over", secondParticipantId };
  }

  const { defaultBranchLabel, defaultLabel } = resolveSequenceFragmentKind(kind);

  return {
    ...base,
    branches:
      defaultBranchLabel === undefined
        ? undefined
        : [{ id: "branch_1", label: defaultBranchLabel }],
    kind,
    label: defaultLabel,
    secondParticipantId,
  };
}
