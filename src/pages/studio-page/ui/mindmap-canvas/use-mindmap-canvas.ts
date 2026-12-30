import { useRef, useState } from "react";
import {
  layoutMindmap,
  toMindmapArrangement,
  updateMindmapTopic,
} from "../../../../entities/flowchart";
import { useTransientNodes } from "../diagram-canvas/use-transient-nodes";
import { carryBranches, toMindmapEdges, toMindmapNodes } from "./mindmap-canvas-elements";
import type { MindmapCanvasInstance, MindmapCanvasProps } from "./mindmap-canvas-types";
import { revealFocusedTopic } from "./mindmap-canvas-view";
import { useMindmapCommands } from "./use-mindmap-commands";
import { useMindmapDrop } from "./use-mindmap-drop";

export function useMindmapCanvas(props: MindmapCanvasProps) {
  const { diagram, onEdit, selection } = props;
  const canvasRef = useRef<HTMLElement>(null);
  const [instance, setInstance] = useState<MindmapCanvasInstance | undefined>();
  const [editingTopicId, setEditingTopicId] = useState<string | undefined>();
  const layouts = layoutMindmap(diagram.mindmapModel);
  const drop = useMindmapDrop({
    diagram,
    instance,
    layouts,
    onEdit,
    onMoved: () => canvasRef.current?.focus({ preventScroll: true }),
  });
  const canvasNodes = useTransientNodes({
    diagramKey: `${diagram.id}:${diagram.updatedAt}:${drop.dragPositionResetCount}`,
    nodes: toMindmapNodes({
      dropTarget: drop.dropTarget,
      editing: {
        editingTopicId,
        onBeginEdit: setEditingTopicId,
        onCommitLabel: (topicId, label) => {
          void onEdit((current) => updateMindmapTopic(current, { label, topicId })).then((next) => {
            if (next !== undefined)
              revealFocusedTopic(instance, layoutMindmap(next.mindmapModel), topicId);
          });
        },
        onEndEdit: () => {
          setEditingTopicId(undefined);
        },
      },
      layouts,
      selection,
    }),
    selection,
  });
  const commands = useMindmapCommands({
    ...props,
    canvasNodes,
    canvasRef,
    instance,
    layouts,
    onBeginEdit: setEditingTopicId,
  });

  const [selectedId, ...otherSelectedIds] = canvasNodes.selectedIds;
  const isStill = otherSelectedIds.length === 0 && editingTopicId === undefined && !drop.isDragging;

  return {
    activeTopic: isStill ? layouts.find(({ topic }) => topic.id === selectedId) : undefined,
    arrangement: toMindmapArrangement(diagram.mindmapModel),
    canvasNodes,
    canvasRef,
    commands,
    drop,
    edges: toMindmapEdges(layouts),
    nodes: carryBranches(canvasNodes.nodes, layouts),
    setInstance,
  };
}
