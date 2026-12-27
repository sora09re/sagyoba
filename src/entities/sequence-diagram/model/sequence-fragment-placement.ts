import { isSequenceFragment } from "./sequence-extension";
import { canHaveSequenceBranches } from "./sequence-fragment-kinds";
import {
  type SequenceSlot,
  toSequenceFragmentBranches,
  toSequenceTree,
} from "./sequence-fragment-tree";
import type {
  SequenceDiagram,
  SequenceExtension,
  SequenceFragment,
  SequenceMessage,
} from "./sequence-diagram-types";

/**
 * 木の上での位置を parentId・sectionId・order に書き戻す。
 * order は、Mermaid に書く順に 1 から振る。変わるところがなければ、同じ図を返す。
 */
export function normalizeSequenceDiagram(diagram: SequenceDiagram): SequenceDiagram {
  return applySequencePlacement(diagram, toSequencePlacement(toSequenceTree(diagram)));
}

type PlacementNode = {
  readonly id: string;
  readonly sections?: readonly {
    readonly children: readonly PlacementNode[];
    readonly sectionId: string | undefined;
  }[];
};

type Placement = { readonly order: number } & SequenceSlot;

export type SequencePlacement = ReadonlyMap<string, Placement>;

/** 木の上での位置から、親・区切り・順番（上から 1, 2, ...）を決める。 */
export function toSequencePlacement(nodes: readonly PlacementNode[]): SequencePlacement {
  const placement = new Map<string, Placement>();
  let order = 1;
  const visit = (children: readonly PlacementNode[], slot: SequenceSlot) => {
    children.forEach((node) => {
      placement.set(node.id, { order, ...slot });
      order += 1;
      node.sections?.forEach((section) => {
        visit(section.children, { parentId: node.id, sectionId: section.sectionId });
      });
    });
  };

  visit(nodes, {});

  return placement;
}

/**
 * 決めた位置（親・区切り・順番）を図に書き戻す。位置のないものは図から消す。
 * 変わるところがなければ、同じ図を返す。
 */
export function applySequencePlacement(
  diagram: SequenceDiagram,
  placement: SequencePlacement,
): SequenceDiagram {
  const messages = diagram.messages.flatMap((message) => {
    const itemPlacement = placement.get(message.id);

    return itemPlacement === undefined ? [] : [placeMessage(message, itemPlacement)];
  });
  const extensions = diagram.extensions?.flatMap((extension) => {
    const itemPlacement = placement.get(extension.id);

    return itemPlacement === undefined ? [] : [placeExtension(extension, itemPlacement)];
  });
  const changed =
    hasChangedItems(diagram.messages, messages) ||
    hasChangedItems(diagram.extensions ?? [], extensions ?? []);

  return changed ? { ...diagram, extensions, messages } : diagram;
}

function hasChangedItems(before: readonly object[], after: readonly object[]): boolean {
  return before.length !== after.length || after.some((item, index) => item !== before[index]);
}

function isSamePlacement(item: SequenceMessage | SequenceExtension, placement: Placement): boolean {
  return (
    item.order === placement.order &&
    item.parentId === placement.parentId &&
    item.sectionId === placement.sectionId
  );
}

function placeMessage(message: SequenceMessage, placement: Placement): SequenceMessage {
  return isSamePlacement(message, placement)
    ? message
    : {
        ...message,
        order: placement.order,
        parentId: placement.parentId,
        sectionId: placement.sectionId,
      };
}

/** 位置を書き戻し、区切りのない枠には区切りを足す。 */
function placeExtension(extension: SequenceExtension, placement: Placement): SequenceExtension {
  const withBranches = isSequenceFragment(extension) ? withOwnBranches(extension) : extension;

  return isSamePlacement(extension, placement)
    ? withBranches
    : {
        ...withBranches,
        order: placement.order,
        parentId: placement.parentId,
        sectionId: placement.sectionId,
      };
}

function withOwnBranches(fragment: SequenceFragment): SequenceFragment {
  const branches = canHaveSequenceBranches(fragment.kind)
    ? toSequenceFragmentBranches(fragment)
    : undefined;

  return fragment.branches === branches ? fragment : { ...fragment, branches };
}
