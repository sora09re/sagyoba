import type { Node, NodeChange } from "@xyflow/react";
import { useState } from "react";
import type { TextDiagramPosition } from "../../../../entities/flowchart";

type Size = { readonly height: number; readonly width: number };
type Selection = { readonly id: string; readonly type: string } | undefined;

/**
 * React Flow から受け取る一時的な状態。どの箱があるかは保存される図だけで決め、
 * ここには選択、ドラッグ中の位置、React Flow が測った箱の大きさだけを持つ。
 */
type TransientNodes = {
  /** ドラッグ中の位置。図が保存し直されたら（diagramKey が変わったら）使わない。 */
  readonly diagramKey: string;
  readonly positions: ReadonlyMap<string, TextDiagramPosition>;
  /** 範囲選択や Shift クリックで選んだ箱。主に選んでいるものが変わったら使わない。 */
  readonly selectedIds: ReadonlySet<string> | undefined;
  readonly selectionKey: string;
};

export function useTransientNodes<TNode extends Node>(input: {
  readonly diagramKey: string;
  readonly nodes: readonly TNode[];
  readonly selection: Selection;
}) {
  const selectionKey = toSelectionKey(input.selection);
  const [transient, setTransient] = useState<TransientNodes>({
    diagramKey: input.diagramKey,
    positions: new Map(),
    selectedIds: undefined,
    selectionKey,
  });
  // 箱の大きさは中身で決まる。ノードを作り直すたびに measured がないと、React Flow は線を描けなくなるので、
  // 測った大きさは図が変わっても持ち続ける（中身が変われば React Flow が測り直して知らせる）。
  const [sizes, setSizes] = useState<ReadonlyMap<string, Size>>(new Map());
  const current = resolveTransient(transient, input.diagramKey, selectionKey);
  const nodes = input.nodes.map((node) => mergeTransient(node, current, sizes));

  const selectNodes = (nodeIds: readonly string[], nextSelection: Selection) => {
    setTransient((latest) => ({
      ...resolveTransient(latest, input.diagramKey, selectionKey),
      selectedIds: new Set(nodeIds),
      selectionKey: toSelectionKey(nextSelection),
    }));
  };

  return {
    deselectAllNodes: () => {
      const nextSelection = undefined;
      selectNodes([], nextSelection);
    },
    handleNodesChange: (changes: readonly NodeChange<TNode>[]) => {
      setSizes((currentSizes) => applySizeChanges(currentSizes, changes));
      setTransient((latest) =>
        applyTransientChanges(
          resolveTransient(latest, input.diagramKey, selectionKey),
          changes,
          nodes,
        ),
      );
    },
    nodes,
    selectNodes,
    selectedIds: nodes.flatMap((node) => (node.selected === true ? [node.id] : [])),
  };
}

function mergeTransient<TNode extends Node>(
  node: TNode,
  transient: TransientNodes,
  sizes: ReadonlyMap<string, Size>,
): TNode {
  if (isFixedByDiagram(node)) return node;
  return {
    ...node,
    // measured がないと、React Flow は測ったばかりの「つなぐ点」まで捨て、測り直さないので線が消える。
    measured: node.measured ?? sizes.get(node.id) ?? {},
    position: transient.positions.get(node.id) ?? node.position,
    selected:
      transient.selectedIds === undefined ? node.selected : transient.selectedIds.has(node.id),
  };
}

function isFixedByDiagram(node: Node): boolean {
  return node.selectable === false;
}

function toSelectionKey(selection: Selection): string {
  return `${selection?.type ?? ""}:${selection?.id ?? ""}`;
}

function resolveTransient(
  transient: TransientNodes,
  diagramKey: string,
  selectionKey: string,
): TransientNodes {
  return {
    diagramKey,
    positions: transient.diagramKey === diagramKey ? transient.positions : new Map(),
    selectedIds: transient.selectionKey === selectionKey ? transient.selectedIds : undefined,
    selectionKey,
  };
}

function applySizeChanges<TNode extends Node>(
  sizes: ReadonlyMap<string, Size>,
  changes: readonly NodeChange<TNode>[],
): ReadonlyMap<string, Size> {
  const dimensionChanges = changes.flatMap((change) =>
    change.type === "dimensions" && change.dimensions !== undefined
      ? [[change.id, change.dimensions] as const]
      : [],
  );
  if (dimensionChanges.length === 0) return sizes;
  const next = new Map(sizes);
  for (const [id, size] of dimensionChanges)
    next.set(id, { height: size.height, width: size.width });
  return next;
}

function applyTransientChanges<TNode extends Node>(
  transient: TransientNodes,
  changes: readonly NodeChange<TNode>[],
  nodes: readonly TNode[],
): TransientNodes {
  const positions = new Map(transient.positions);
  const selectedIds = new Set(
    transient.selectedIds ?? nodes.flatMap((node) => (node.selected === true ? [node.id] : [])),
  );
  let selectionChanged = false;
  for (const change of changes) {
    if (change.type === "position" && change.position !== undefined) {
      positions.set(change.id, change.position);
    }
    if (change.type === "select") {
      selectionChanged = true;
      if (change.selected) selectedIds.add(change.id);
      else selectedIds.delete(change.id);
    }
  }
  return {
    ...transient,
    positions,
    selectedIds: selectionChanged ? selectedIds : transient.selectedIds,
  };
}
