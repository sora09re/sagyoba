import { applySequencePlacement, toSequencePlacement } from "./sequence-fragment-placement";
import { type SequenceTreeNode, toSequenceTree } from "./sequence-fragment-tree";
import type { SequenceDiagram } from "./sequence-diagram-types";

/** 並べ替えのために、木を書き換えられる形にしたもの。 */
export type MutableNode = {
  readonly id: string;
  readonly sections?: MutableSection[];
};

export type MutableSection = {
  children: MutableNode[];
  readonly sectionId: string | undefined;
};

export type Ancestor = { readonly id: string; readonly sectionId: string | undefined };

export type Location = {
  /** 外側から順に、通ってきた枠と区切り。 */
  readonly ancestors: readonly Ancestor[];
  readonly index: number;
  readonly node: MutableNode;
  readonly section: MutableSection;
};

export function toMutableRoot(diagram: SequenceDiagram): MutableSection {
  return {
    children: toSequenceTree(diagram).map((node) => toMutableNode(node)),
    sectionId: undefined,
  };
}

function toMutableNode(node: SequenceTreeNode): MutableNode {
  return node.type === "container"
    ? {
        id: node.id,
        sections: node.sections.map((section) => ({
          children: section.children.map((child) => toMutableNode(child)),
          sectionId: section.sectionId,
        })),
      }
    : { id: node.id };
}

/** 書き換えた木の形を、図の parentId・sectionId・order に書き戻す。木にないものは消す。 */
export function writeBack(diagram: SequenceDiagram, root: MutableSection): SequenceDiagram {
  return applySequencePlacement(diagram, toSequencePlacement(root.children));
}

export function findLocation(
  section: MutableSection,
  id: string,
  ancestors: readonly Ancestor[] = [],
): Location | undefined {
  const index = section.children.findIndex((child) => child.id === id);
  const node = section.children[index];

  if (node !== undefined) {
    return { ancestors, index, node, section };
  }

  for (const child of section.children) {
    const found = findInSections(child, id, ancestors);

    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
}

function findInSections(
  node: MutableNode,
  id: string,
  ancestors: readonly Ancestor[],
): Location | undefined {
  for (const section of node.sections ?? []) {
    const found = findLocation(section, id, [
      ...ancestors,
      { id: node.id, sectionId: section.sectionId },
    ]);

    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
}

/** 置く先の区切り。parentId がなければ、どの枠にも入れない一番外側。 */
export function findTargetSection(
  root: MutableSection,
  target: { readonly parentId?: string; readonly sectionId?: string },
): MutableSection | undefined {
  if (target.parentId === undefined) {
    return root;
  }

  return findLocation(root, target.parentId)?.node.sections?.find(
    (section) => section.sectionId === target.sectionId,
  );
}

export function containsNode(node: MutableNode, id: string | undefined): boolean {
  return id !== undefined && collectIds(node).includes(id);
}

export function toCommonPrefix(paths: readonly (readonly Ancestor[])[]): readonly Ancestor[] {
  const [first = [], ...rest] = paths;
  let length = first.length;

  rest.forEach((path) => {
    let index = 0;

    while (
      index < length &&
      path[index]?.id === first[index]?.id &&
      path[index]?.sectionId === first[index]?.sectionId
    ) {
      index += 1;
    }

    length = index;
  });

  return first.slice(0, length);
}

/** 共通の祖先の列から、両方を含む一番内側の区切りを探す。 */
export function findSectionByAncestors(
  root: MutableSection,
  ancestors: readonly Ancestor[],
): MutableSection {
  const innermost = ancestors.at(-1);

  if (innermost === undefined) {
    return root;
  }

  return (
    findLocation(root, innermost.id)?.node.sections?.find(
      (section) => section.sectionId === innermost.sectionId,
    ) ?? root
  );
}

export function collectIds(node: MutableNode): readonly string[] {
  return [
    node.id,
    ...(node.sections ?? []).flatMap((section) =>
      section.children.flatMap((child) => collectIds(child)),
    ),
  ];
}
