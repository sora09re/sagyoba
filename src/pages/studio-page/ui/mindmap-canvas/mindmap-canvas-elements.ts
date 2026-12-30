import type { Edge } from "@xyflow/react";
import {
  resolveFlowchartNodeColor,
  type MindmapPlacement,
  type MindmapTopicLayout,
} from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import type { MindmapSelection } from "../../model/studio-tools/element-selection";
import type { MindmapCanvasNode } from "./mindmap-canvas-types";

const branchColorIds = ["blue", "orange", "green", "purple", "pink", "yellow", "red"] as const;

function toBranchColor(layout: MindmapTopicLayout): string | undefined {
  return layout.side === "root"
    ? undefined
    : resolveFlowchartNodeColor(branchColorIds[layout.branchIndex % branchColorIds.length])?.stroke;
}

type LabelEditing = Pick<
  MindmapCanvasNode["data"],
  "onBeginEdit" | "onCommitLabel" | "onEndEdit"
> & { readonly editingTopicId: string | undefined };

export function toMindmapNodes({
  dropTarget,
  editing: { editingTopicId, ...editingActions },
  layouts,
  selection,
}: {
  readonly dropTarget: MindmapPlacement | undefined;
  readonly editing: LabelEditing;
  readonly layouts: readonly MindmapTopicLayout[];
  readonly selection: MindmapSelection | undefined;
}): MindmapCanvasNode[] {
  return layouts.map((layout) => {
    const { position, side, size, topic } = layout;
    return {
      ...size,
      ariaLabel: t("トピック {0}", topic.label),
      data: {
        ...editingActions,
        color: toBranchColor(layout),
        dropSide: dropTarget?.topicId === topic.id ? dropTarget.side : undefined,
        isEditing: editingTopicId === topic.id,
        openSide: side === "root" || topic.children.length > 0 ? undefined : side,
        topic,
      },
      draggable: side !== "root",
      id: topic.id,
      // 大きさは図で決まる。React Flow が測るのを待つと、足したトピックの入力欄にすぐ移れない。
      measured: size,
      position,
      selected: selection?.id === topic.id,
      type: "mindmap-topic",
      zIndex: 1,
    };
  });
}

export function toMindmapEdges(layouts: readonly MindmapTopicLayout[]): Edge[] {
  return layouts.flatMap((layout) =>
    layout.side === "root"
      ? []
      : [
          {
            focusable: false,
            id: `${layout.topic.id}:line`,
            selectable: false,
            source: layout.parentId,
            sourceHandle: layout.side,
            style: { stroke: toBranchColor(layout), strokeWidth: 2 },
            target: layout.topic.id,
            targetHandle: layout.side === "right" ? "left" : "right",
          },
        ],
  );
}

/** ドラッグしているトピックの下の枝を、同じだけ動かす。 */
export function carryBranches(
  nodes: readonly MindmapCanvasNode[],
  layouts: readonly MindmapTopicLayout[],
): MindmapCanvasNode[] {
  const offsets = new Map<string, { readonly x: number; readonly y: number }>();
  return nodes.map((node, index) => {
    const layout = layouts[index];
    const own = {
      x: node.position.x - layout.position.x,
      y: node.position.y - layout.position.y,
    };
    const parentOffset = layout.side === "root" ? undefined : offsets.get(layout.parentId);
    const isMoved = own.x !== 0 || own.y !== 0;
    const offset = isMoved ? own : (parentOffset ?? own);
    offsets.set(node.id, offset);
    return isMoved
      ? node
      : {
          ...node,
          position: { x: layout.position.x + offset.x, y: layout.position.y + offset.y },
        };
  });
}
