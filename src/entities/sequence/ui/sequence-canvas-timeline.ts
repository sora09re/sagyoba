import type { SequenceDiagram } from "../model/sequence-diagram-types";
import type { SequenceDropTarget } from "../model/sequence-fragment-editing";
import {
  type SequenceSlot,
  type SequenceTreeNode,
  toSequenceTree,
} from "../model/sequence-fragment-tree";

/** キャンバスの1行。メッセージ・ノートのほか、枠の上端・区切り・下端・空の区切りにも行を取る。 */
type SequenceTimelineRow =
  | { readonly id: string; readonly type: "message" | "note" }
  | { readonly id: string; readonly type: "fragment-end" | "fragment-start" }
  | { readonly branchId: string; readonly id: string; readonly type: "fragment-branch" }
  | { readonly id: string; readonly sectionId: string | undefined; readonly type: "empty" };

/** 枠（と活性化）が使う行。 */
export type SequenceContainerRows = {
  readonly branchRows: readonly { readonly branchId: string; readonly row: number }[];
  /** 中身の最初と最後の行。中身がないときは、空の区切りの行。 */
  readonly contentFirstRow: number;
  readonly contentLastRow: number;
  readonly depth: number;
  readonly endRow: number;
  readonly id: string;
  readonly isFragment: boolean;
  readonly startRow: number;
};

/**
 * ドラッグで置ける場所。row の行の上端（at が "top"）か真ん中（"center"、空の区切り）に置く。
 * ancestors は、その場所を囲む枠の ID（外側から）。
 */
export type SequenceDropGap = {
  readonly ancestors: readonly string[];
  readonly at: "center" | "top";
  readonly row: number;
  readonly target: SequenceDropTarget;
};

export type SequenceTimelineLayout = {
  readonly containers: ReadonlyMap<string, SequenceContainerRows>;
  readonly gaps: readonly SequenceDropGap[];
  readonly messageRowIndexById: ReadonlyMap<string, number>;
  readonly noteRowIndexById: ReadonlyMap<string, number>;
  readonly rowCount: number;
  readonly rows: readonly SequenceTimelineRow[];
  /** メッセージ・ノート・枠が、今どの枠のどの区切りにあるか。 */
  readonly slotById: ReadonlyMap<string, SequenceSlot>;
  readonly tree: readonly SequenceTreeNode[];
};

type Builder = {
  readonly containers: Map<string, SequenceContainerRows>;
  readonly gaps: SequenceDropGap[];
  readonly rows: SequenceTimelineRow[];
  readonly slotById: Map<string, SequenceSlot>;
};

export function createSequenceTimelineLayout(diagram: SequenceDiagram): SequenceTimelineLayout {
  const tree = toSequenceTree(diagram);
  const builder: Builder = { containers: new Map(), gaps: [], rows: [], slotById: new Map() };

  addSection(builder, tree, {}, []);

  const messageRowIndexById = new Map<string, number>();
  const noteRowIndexById = new Map<string, number>();

  builder.rows.forEach((row, index) => {
    if (row.type === "message") {
      messageRowIndexById.set(row.id, index);
    } else if (row.type === "note") {
      noteRowIndexById.set(row.id, index);
    }
  });

  return {
    containers: builder.containers,
    gaps: builder.gaps,
    messageRowIndexById,
    noteRowIndexById,
    rowCount: builder.rows.length,
    rows: builder.rows,
    slotById: builder.slotById,
    tree,
  };
}

function addSection(
  builder: Builder,
  children: readonly SequenceTreeNode[],
  slot: SequenceSlot,
  ancestors: readonly string[],
): void {
  if (children.length === 0 && slot.parentId !== undefined) {
    builder.gaps.push({ ancestors, at: "center", row: builder.rows.length, target: slot });
    builder.rows.push({ id: slot.parentId, sectionId: slot.sectionId, type: "empty" });
    return;
  }

  children.forEach((child) => {
    builder.gaps.push({
      ancestors,
      at: "top",
      row: builder.rows.length,
      target: { ...slot, beforeItemId: child.id },
    });
    builder.slotById.set(child.id, slot);
    addNode(builder, child, ancestors);
  });
  builder.gaps.push({ ancestors, at: "top", row: builder.rows.length, target: slot });
}

function addNode(builder: Builder, node: SequenceTreeNode, ancestors: readonly string[]): void {
  if (node.type !== "container") {
    builder.rows.push({ id: node.id, type: node.type });
    return;
  }

  const isFragment = node.item.kind !== "activation";
  const inner = [...ancestors, node.id];
  const startRow = builder.rows.length;
  const branchRows: { branchId: string; row: number }[] = [];

  if (isFragment) {
    builder.rows.push({ id: node.id, type: "fragment-start" });
  }

  const contentFirstRow = builder.rows.length;

  node.sections.forEach((section) => {
    if (section.sectionId !== undefined) {
      branchRows.push({ branchId: section.sectionId, row: builder.rows.length });
      builder.rows.push({ branchId: section.sectionId, id: node.id, type: "fragment-branch" });
    }

    addSection(
      builder,
      section.children,
      { parentId: node.id, sectionId: section.sectionId },
      inner,
    );
  });

  const contentLastRow = builder.rows.length - 1;

  if (isFragment) {
    builder.rows.push({ id: node.id, type: "fragment-end" });
  }

  builder.containers.set(node.id, {
    branchRows,
    contentFirstRow,
    contentLastRow,
    depth: ancestors.length,
    endRow: builder.rows.length - 1,
    id: node.id,
    isFragment,
    startRow,
  });
}
