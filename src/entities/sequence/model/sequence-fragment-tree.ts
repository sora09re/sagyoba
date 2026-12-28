import { isSequenceFragment } from "./sequence-extension";
import { canHaveSequenceBranches, resolveSequenceFragmentKind } from "./sequence-fragment-kinds";
import type {
  SequenceActivation,
  SequenceDiagram,
  SequenceExtension,
  SequenceFragment,
  SequenceFragmentBranch,
  SequenceMessage,
  SequenceNote,
} from "./sequence-diagram-types";
import { byOrder } from "../../../shared/lib/ordered-items";

/**
 * 図の中身を、Mermaid に書く順の木にしたもの。
 * 枠（と活性化）は区切りを持ち、区切りの中にメッセージ・ノート・枠が並ぶ。
 */
export type SequenceTreeNode =
  | { readonly id: string; readonly item: SequenceMessage; readonly type: "message" }
  | { readonly id: string; readonly item: SequenceNote; readonly type: "note" }
  | {
      readonly id: string;
      readonly item: SequenceActivation | SequenceFragment;
      readonly sections: readonly SequenceTreeSection[];
      readonly type: "container";
    };

type SequenceTreeSection = {
  readonly children: readonly SequenceTreeNode[];
  readonly label: string;
  /** undefined は、枠の最初の区切り。 */
  readonly sectionId: string | undefined;
};

/** 中に入れる先。parentId がないときは、どの枠にも入れない。 */
export type SequenceSlot = {
  readonly parentId?: string;
  readonly sectionId?: string;
};

type Item =
  | { readonly item: SequenceMessage; readonly type: "message" }
  | { readonly item: SequenceExtension; readonly type: "extension" };

/** 枠の区切り。まだ1つもなければ、はじめの名前で1つ作る。 */
export function toSequenceFragmentBranches(
  fragment: SequenceFragment,
): readonly SequenceFragmentBranch[] {
  if (!canHaveSequenceBranches(fragment.kind)) {
    return [];
  }

  return (
    fragment.branches ?? [
      {
        id: "branch_1",
        label: resolveSequenceFragmentKind(fragment.kind).defaultBranchLabel ?? "",
      },
    ]
  );
}

/** 図を木にする。親が見つからないもの・親子が輪になるものは、外側へ出す。 */
export function toSequenceTree(diagram: SequenceDiagram): readonly SequenceTreeNode[] {
  const extensions = diagram.extensions ?? [];
  const containers = new Map(
    extensions
      .filter((extension) => extension.kind !== "note")
      .map((extension) => [extension.id, extension] as const),
  );
  const items: readonly Item[] = [
    ...diagram.messages.map((item) => ({ item, type: "message" as const })),
    ...extensions.map((item) => ({ item, type: "extension" as const })),
  ];
  const declaredParent = (id: string, parentId: string | undefined) =>
    parentId !== undefined && parentId !== id && containers.has(parentId) ? parentId : undefined;
  const parentById = new Map(
    items.map((entry) => [entry.item.id, declaredParent(entry.item.id, entry.item.parentId)]),
  );

  cutParentCycles(parentById);

  const childrenByKey = new Map<string, Item[]>();

  items.forEach((entry) => {
    const parentId = parentById.get(entry.item.id);
    const parent = parentId === undefined ? undefined : containers.get(parentId);
    const sectionId =
      parent !== undefined &&
      isSequenceFragment(parent) &&
      toSequenceFragmentBranches(parent).some((branch) => branch.id === entry.item.sectionId)
        ? entry.item.sectionId
        : undefined;
    const key = toSectionKey(parentId, sectionId);

    childrenByKey.set(key, [...(childrenByKey.get(key) ?? []), entry]);
  });

  const toNodes = (parentId?: string, sectionId?: string) =>
    (childrenByKey.get(toSectionKey(parentId, sectionId)) ?? [])
      .toSorted(compareItems)
      .map((entry) => toNode(entry));
  const toNode = (entry: Item): SequenceTreeNode => {
    if (entry.type === "message") {
      return { id: entry.item.id, item: entry.item, type: "message" };
    }

    const extension = entry.item;

    if (extension.kind === "note") {
      return { id: extension.id, item: extension, type: "note" };
    }

    return {
      id: extension.id,
      item: extension,
      sections: [
        {
          children: toNodes(extension.id),
          label: extension.label,
          sectionId: undefined,
        },
        ...(isSequenceFragment(extension) ? toSequenceFragmentBranches(extension) : []).map(
          (branch) => ({
            children: toNodes(extension.id, branch.id),
            label: branch.label,
            sectionId: branch.id,
          }),
        ),
      ],
      type: "container",
    };
  };

  return toNodes();
}

/** 木を上から順にたどる。 */
export function flattenSequenceTree(
  nodes: readonly SequenceTreeNode[],
): readonly SequenceTreeNode[] {
  return nodes.flatMap((node) =>
    node.type === "container"
      ? [node, ...node.sections.flatMap((section) => flattenSequenceTree(section.children))]
      : [node],
  );
}

function cutParentCycles(parentById: Map<string, string | undefined>): void {
  [...parentById.keys()].forEach((id) => {
    const seen = new Set<string>([id]);
    let current = parentById.get(id);

    while (current !== undefined) {
      if (seen.has(current)) {
        parentById.set(id, undefined);
        return;
      }

      seen.add(current);
      current = parentById.get(current);
    }
  });
}

function toSectionKey(parentId: string | undefined, sectionId: string | undefined): string {
  return `${parentId ?? ""}\u0000${sectionId ?? ""}`;
}

function compareItems(left: Item, right: Item): number {
  if (left.item.order !== right.item.order) {
    return byOrder(left.item, right.item);
  }

  const typeOrder = toTypeOrder(left) - toTypeOrder(right);

  return typeOrder === 0 ? left.item.id.localeCompare(right.item.id) : typeOrder;
}

function toTypeOrder(entry: Item): number {
  if (entry.type === "message") {
    return 1;
  }

  return entry.item.kind === "note" ? 2 : 0;
}
