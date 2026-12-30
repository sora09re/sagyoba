import { useRef, useState } from "react";
import { layoutMindmap, updateMindmapTopic } from "../../../../entities/flowchart";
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
    diagramKey: `${diagram.id}:${diagram.updatedAt}:${drop.refusedDropCount}`,
    nodes: toMindmapNodes({
      dropTarget: drop.dropTarget,
      editing: {
        editingTopicId,
        onBeginEdit: setEditingTopicId,
        onCommitLabel: (topicId, label) => {
          void onEdit((current) => updateMindmapTopic(current, { label, topicId })).then((next) => {
            // 文字が増えて画面の外へ伸びたとき、キー操作を続ける人にだけ見せる。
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

  return {
    canvasNodes,
    canvasRef,
    commands,
    drop,
    edges: toMindmapEdges(layouts),
    nodes: carryBranches(canvasNodes.nodes, layouts),
    setInstance,
  };
}
