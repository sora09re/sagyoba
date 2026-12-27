/** テストで使う、枠（Loop・Alt など）を含むシーケンス図をランダムに編集する操作。 */
import { constantFrom, integer, oneof, record, type Arbitrary } from "fast-check";
import {
  addSequenceParticipant,
  removeSequenceMessage,
  renameSequenceParticipant,
} from "./sequence-diagram";
import { addSequenceExtension } from "./sequence-diagram-extension";
import {
  addSequenceFragmentBranch,
  changeSequenceFragmentKind,
  removeSequenceFragmentBranch,
  renameSequenceFragmentBranch,
} from "./sequence-fragment-branches";
import {
  moveSequenceItem,
  removeSequenceFragment,
  unwrapSequenceFragment,
  wrapSequenceItemsInFragment,
} from "./sequence-fragment-editing";
import { isSequenceFragment } from "./sequence-extension";
import { sequenceFragmentKinds } from "./sequence-fragment-kinds";
import {
  flattenSequenceTree,
  toSequenceFragmentBranches,
  toSequenceTree,
} from "./sequence-fragment-tree";
import { insertSequenceMessage } from "./sequence-message-insert";
import type { SequenceDiagram } from "./sequence-diagram-types";
import { byOrder } from "../../../shared/lib/ordered-items";

export type SequenceEdit = (diagram: SequenceDiagram) => SequenceDiagram;

const labels = [
  "リクエスト",
  "ログイン画面でメールアドレスとパスワードを入力して送信する",
  "Authorization ヘッダーの Bearer トークンを検証する",
  "200 OK",
] as const;
const fragmentKindIds = sequenceFragmentKinds.map((kind) => kind.id);
const index = integer({ max: 30, min: 0 });

function pick<T>(items: readonly T[], position: number): T | undefined {
  return items.length === 0 ? undefined : items[position % items.length];
}

function toItemIds(diagram: SequenceDiagram): readonly string[] {
  return flattenSequenceTree(toSequenceTree(diagram)).map((node) => node.id);
}

/** 図にない枠を親に持つものの、親の ID。 */
export function toOrphanParentIds(diagram: SequenceDiagram): readonly string[] {
  const containerIds = new Set(toSequenceContainerIds(diagram));

  return [...diagram.messages, ...(diagram.extensions ?? [])].flatMap((item) =>
    item.parentId === undefined || containerIds.has(item.parentId) ? [] : [item.parentId],
  );
}

function toSequenceContainerIds(diagram: SequenceDiagram): readonly string[] {
  return (diagram.extensions ?? [])
    .filter((extension) => extension.kind !== "note")
    .map((extension) => extension.id);
}

/** 置く先の候補。どの枠の、どの区切りでもよい。 */
function toSlots(diagram: SequenceDiagram) {
  return [
    {},
    ...(diagram.extensions ?? [])
      .filter((extension) => isSequenceFragment(extension))
      .flatMap((extension) =>
        [undefined, ...toSequenceFragmentBranches(extension).map((branch) => branch.id)].map(
          (sectionId) => ({ parentId: extension.id, sectionId }),
        ),
      ),
  ];
}

function toBranchedFragments(diagram: SequenceDiagram) {
  return (diagram.extensions ?? [])
    .filter((extension) => isSequenceFragment(extension))
    .filter(({ branches = [] }) => branches.length > 0);
}

const insertMessage = record({
  before: integer({ max: 30, min: -1 }),
  from: index,
  label: constantFrom(...labels),
  to: index,
}).map((input): SequenceEdit => (diagram) => {
  const participants = diagram.participants.toSorted(byOrder);

  return insertSequenceMessage(diagram, {
    beforeItemId: pick(toItemIds(diagram), input.before),
    fromParticipantId: pick(participants, input.from)?.id ?? "",
    label: input.label,
    toParticipantId: pick(participants, input.to)?.id ?? "",
  });
});

const baseEdits = [
  constantFrom<SequenceEdit>((diagram) => addSequenceParticipant(diagram)),
  constantFrom<SequenceEdit>((diagram) => addSequenceExtension(diagram, { kind: "note" })),
  insertMessage,
  insertMessage,
  record({ at: index, label: constantFrom(...labels) }).map(
    (input): SequenceEdit =>
      (diagram) =>
        renameSequenceParticipant(diagram, {
          label: input.label,
          participantId: pick(diagram.participants, input.at)?.id ?? "",
        }),
  ),
  index.map(
    (at): SequenceEdit =>
      (diagram) =>
        removeSequenceMessage(diagram, { messageId: pick(diagram.messages, at)?.id ?? "" }),
  ),
] as const;

const fragmentEdits = [
  record({ first: index, kind: constantFrom(...fragmentKindIds), last: index }).map(
    (input): SequenceEdit =>
      (diagram) => {
        const ids = toItemIds(diagram);

        return wrapSequenceItemsInFragment(diagram, {
          itemIds: [pick(ids, input.first), pick(ids, input.last)].filter(
            (id): id is string => id !== undefined,
          ),
          kind: input.kind,
        });
      },
  ),
  record({ before: integer({ max: 30, min: -1 }), item: index, slot: index }).map(
    (input): SequenceEdit =>
      (diagram) => {
        const ids = toItemIds(diagram);

        return moveSequenceItem(diagram, {
          itemId: pick(ids, input.item) ?? "",
          target: { ...pick(toSlots(diagram), input.slot), beforeItemId: pick(ids, input.before) },
        });
      },
  ),
  record({ at: index, label: constantFrom(...labels) }).map(
    (input): SequenceEdit =>
      (diagram) =>
        addSequenceFragmentBranch(diagram, {
          fragmentId: pick(toSequenceContainerIds(diagram), input.at) ?? "",
          label: input.label,
        }),
  ),
  record({ at: index, branch: index }).map((input): SequenceEdit => (diagram) => {
    const fragment = pick(toBranchedFragments(diagram), input.at);

    return removeSequenceFragmentBranch(diagram, {
      branchId: pick(fragment?.branches ?? [], input.branch)?.id ?? "",
      fragmentId: fragment?.id ?? "",
    });
  }),
  record({ at: index, label: constantFrom(...labels) }).map((input): SequenceEdit => (diagram) => {
    const fragment = pick(toBranchedFragments(diagram), input.at);

    return renameSequenceFragmentBranch(diagram, {
      branchId: fragment?.branches?.[0]?.id ?? "",
      fragmentId: fragment?.id ?? "",
      label: input.label,
    });
  }),
  record({ at: index, kind: constantFrom(...fragmentKindIds) }).map(
    (input): SequenceEdit =>
      (diagram) =>
        changeSequenceFragmentKind(diagram, {
          fragmentId: pick(toSequenceContainerIds(diagram), input.at) ?? "",
          kind: input.kind,
        }),
  ),
  index.map(
    (at): SequenceEdit =>
      (diagram) =>
        unwrapSequenceFragment(diagram, {
          fragmentId: pick(toSequenceContainerIds(diagram), at) ?? "",
        }),
  ),
  index.map(
    (at): SequenceEdit =>
      (diagram) =>
        removeSequenceFragment(diagram, {
          fragmentId: pick(toSequenceContainerIds(diagram), at) ?? "",
        }),
  ),
] as const;

/** キャンバスでできる編集（枠を作る・出し入れ・区切り・種類の変更・外す・消す）を、ランダムに1つ選ぶ。 */
export const sequenceFragmentEditArbitrary: Arbitrary<SequenceEdit> = oneof(
  ...baseEdits,
  ...fragmentEdits,
);
