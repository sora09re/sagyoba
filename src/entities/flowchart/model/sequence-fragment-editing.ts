import { createAvailableId } from "./diagram-element-id";
import { toSequenceExtensionParticipantIds } from "./sequence-extension";
import { canHaveSequenceBranches, resolveSequenceFragmentKind } from "./sequence-fragment-kinds";
import { normalizeSequenceDiagram } from "./sequence-fragment-placement";
import {
  collectIds,
  containsNode,
  findLocation,
  findSectionByAncestors,
  findTargetSection,
  type Location,
  type MutableNode,
  type MutableSection,
  toCommonPrefix,
  toMutableRoot,
  writeBack,
} from "./sequence-fragment-structure";
import type { SequenceSlot } from "./sequence-fragment-tree";
import type { SequenceDiagram, SequenceFragment, SequenceFragmentKind } from "./types";
import { byOrder } from "./ordered-items";

/** 置く場所。beforeItemId があれば、その前に置く。なければ区切りの最後に置く。 */
export type SequenceDropTarget = SequenceSlot & { readonly beforeItemId?: string };

/**
 * 選んだものを枠で囲む。離れたものを選んだときは、間にあるものもまとめて囲む。
 * 別々の枠の中にあるものを選んだときは、両方を含む一番内側の区切りで囲む。
 */
export function wrapSequenceItemsInFragment(
  diagram: SequenceDiagram,
  input: { readonly itemIds: readonly string[]; readonly kind: SequenceFragmentKind },
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const root = toMutableRoot(base);
  const locations = input.itemIds
    .map((id) => findLocation(root, id))
    .filter((location): location is Location => location !== undefined);

  if (locations.length === 0) {
    return diagram;
  }

  const commonAncestors = toCommonPrefix(locations.map((location) => location.ancestors));
  const section = findSectionByAncestors(root, commonAncestors);
  const indexes = locations.map((location) =>
    toIndexInSection(section, location.ancestors[commonAncestors.length]?.id ?? location.node.id),
  );
  const first = Math.min(...indexes);
  const last = Math.max(...indexes);
  const extensions = base.extensions ?? [];
  const id = createAvailableId(
    "extension",
    extensions.map((extension) => extension.id),
  );
  const wrapped = section.children.slice(first, last + 1);

  section.children.splice(first, wrapped.length, {
    id,
    sections: [{ children: wrapped, sectionId: undefined }],
  });

  const participantIds = toWrappedParticipantIds(base, wrapped);
  const fragment: SequenceFragment = {
    branches: canHaveSequenceBranches(input.kind) ? [] : undefined,
    id,
    kind: input.kind,
    label: resolveSequenceFragmentKind(input.kind).defaultLabel,
    order: 0,
    participantId: participantIds.first,
    secondParticipantId: participantIds.last,
  };

  return writeBack({ ...base, extensions: [...extensions, fragment] }, root);
}

/** ものを、指定した枠の区切りへ動かす。自分の中へは動かせない。 */
export function moveSequenceItem(
  diagram: SequenceDiagram,
  input: { readonly itemId: string; readonly target: SequenceDropTarget },
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const root = toMutableRoot(base);
  const location = findLocation(root, input.itemId);
  const targetSection = findTargetSection(root, input.target);

  if (
    location === undefined ||
    targetSection === undefined ||
    input.target.beforeItemId === input.itemId ||
    containsNode(location.node, input.target.parentId)
  ) {
    return diagram;
  }

  location.section.children.splice(location.index, 1);

  const beforeIndex = targetSection.children.findIndex(
    (child) => child.id === input.target.beforeItemId,
  );

  targetSection.children.splice(
    beforeIndex < 0 ? targetSection.children.length : beforeIndex,
    0,
    location.node,
  );

  const next = writeBack(base, root);

  return next === base ? diagram : next;
}

/** 同じ区切りの中で、1つ上か下と入れ替える。 */
export function moveSequenceItemWithinSection(
  diagram: SequenceDiagram,
  input: { readonly direction: "down" | "up"; readonly itemId: string },
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const root = toMutableRoot(base);
  const location = findLocation(root, input.itemId);
  const otherIndex = (location?.index ?? 0) + (input.direction === "up" ? -1 : 1);
  const other = location?.section.children[otherIndex];

  if (location === undefined || other === undefined) {
    return diagram;
  }

  location.section.children[otherIndex] = location.node;
  location.section.children[location.index] = other;

  return writeBack(base, root);
}

/** 同じ区切りの中で、最初か最後か。上下の移動のボタンを使えるかを決める。 */
export function toSequenceSiblingPosition(
  diagram: SequenceDiagram,
  itemId: string,
): { readonly isFirst: boolean; readonly isLast: boolean } {
  const location = findLocation(toMutableRoot(normalizeSequenceDiagram(diagram)), itemId);

  return {
    isFirst: location === undefined || location.index === 0,
    isLast: location === undefined || location.index === location.section.children.length - 1,
  };
}

/** 枠だけを外す。中身は、枠のあった場所にそのまま残す。 */
export function unwrapSequenceFragment(
  diagram: SequenceDiagram,
  input: { readonly fragmentId: string },
): SequenceDiagram {
  return replaceItem(diagram, input.fragmentId, (fragment) =>
    fragment.sections?.flatMap((section) => section.children),
  );
}

/** 枠を、中身ごと消す。 */
export function removeSequenceFragment(
  diagram: SequenceDiagram,
  input: { readonly fragmentId: string },
): SequenceDiagram {
  return replaceItem(diagram, input.fragmentId, () => []);
}

function replaceItem(
  diagram: SequenceDiagram,
  itemId: string,
  toReplacement: (item: MutableNode) => readonly MutableNode[] | undefined,
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const root = toMutableRoot(base);
  const location = findLocation(root, itemId);
  const replacement = location === undefined ? undefined : toReplacement(location.node);

  if (location === undefined || replacement === undefined) {
    return diagram;
  }

  location.section.children.splice(location.index, 1, ...replacement);

  return writeBack(base, root);
}

function toIndexInSection(section: MutableSection, id: string): number {
  return Math.max(
    0,
    section.children.findIndex((child) => child.id === id),
  );
}

function toWrappedParticipantIds(
  diagram: SequenceDiagram,
  wrapped: readonly MutableNode[],
): { readonly first: string; readonly last: string } {
  const ids = new Set(wrapped.flatMap((node) => collectIds(node)));
  const participantIds = new Set<string>();

  diagram.messages
    .filter((message) => ids.has(message.id))
    .forEach((message) => {
      participantIds.add(message.fromParticipantId);
      participantIds.add(message.toParticipantId);
    });
  (diagram.extensions ?? [])
    .filter((extension) => ids.has(extension.id))
    .forEach((extension) => {
      toSequenceExtensionParticipantIds(extension).forEach((id) => {
        participantIds.add(id);
      });
    });

  const ordered = diagram.participants
    .toSorted(byOrder)
    .filter((participant) => participantIds.size === 0 || participantIds.has(participant.id));
  const first = ordered[0]?.id ?? "";

  return { first, last: ordered.at(-1)?.id ?? first };
}
