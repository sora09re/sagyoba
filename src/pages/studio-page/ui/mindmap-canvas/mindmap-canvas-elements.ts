import type { Edge } from "@xyflow/react";
import type { MindmapPlacement, MindmapTopicLayout } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import type { MindmapSelection } from "../../model/studio-tools/element-selection";
import type { MindmapCanvasNode } from "./mindmap-canvas-types";

const lightText = "#ffffff";
const darkText = "#111827";
const branchColors = [
  { fill: "#2563eb", text: lightText },
  { fill: "#f97316", text: darkText },
  { fill: "#22c55e", text: darkText },
  { fill: "#9333ea", text: lightText },
  { fill: "#dc2626", text: lightText },
  { fill: "#db2777", text: lightText },
  { fill: "#eab308", text: darkText },
] as const;

function toBranchColor({ branch, depth }: MindmapTopicLayout) {
  return branch !== undefined && depth === 1
    ? branchColors[branch.index % branchColors.length]
    : undefined;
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
    const { branch, depth, position, size, textWidth, topic } = layout;
    return {
      ...size,
      ariaLabel: t("トピック {0}", topic.label),
      data: {
        ...editingActions,
        color: toBranchColor(layout),
        depth,
        dropSide: dropTarget?.topicId === topic.id ? dropTarget.side : undefined,
        isEditing: editingTopicId === topic.id,
        textWidth,
        topic,
      },
      draggable: branch !== undefined,
      id: topic.id,
      position,
      selected: selection?.id === topic.id,
      type: "mindmap-topic",
      zIndex: 1,
    };
  });
}

export function toMindmapEdges(layouts: readonly MindmapTopicLayout[]): Edge[] {
  return layouts.flatMap(({ branch, topic }) =>
    branch === undefined
      ? []
      : [
          {
            focusable: false,
            id: `${topic.id}:line`,
            selectable: false,
            source: branch.parentId,
            target: topic.id,
          },
        ],
  );
}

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
    const parentOffset =
      layout.branch === undefined ? undefined : offsets.get(layout.branch.parentId);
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
