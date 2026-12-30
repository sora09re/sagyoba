import { Handle, Position, type NodeProps } from "@xyflow/react";
import { toMindmapTextWidth } from "../../../../entities/flowchart";
import type { MindmapCanvasNode } from "./mindmap-canvas-types";
import { MindmapLabelEditor } from "./mindmap-label-editor";
import { MindmapTopicFrame } from "./mindmap-topic-frame";

declare module "react" {
  interface CSSProperties {
    readonly "--mindmap-branch-color"?: string;
  }
}

export function MindmapTopicNode({ data, dragging, id, selected }: NodeProps<MindmapCanvasNode>) {
  const { color, dropSide, isEditing, topic } = data;
  const classNames = ["mindmap-topic", selected && "is-selected", dragging && "is-dragging"];

  return (
    <div
      className={classNames.filter(Boolean).join(" ")}
      data-drop-side={dropSide}
      data-mindmap-topic-id={id}
      data-open-side={data.openSide}
      data-root={color === undefined ? "" : undefined}
      data-shape={topic.shape}
      style={{ "--mindmap-branch-color": color }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        data.onBeginEdit(id);
      }}
    >
      <MindmapTopicFrame shape={topic.shape} />
      <Handle
        className="mindmap-handle"
        id="left"
        isConnectable={false}
        position={Position.Left}
        type="source"
      />
      <Handle
        className="mindmap-handle"
        id="right"
        isConnectable={false}
        position={Position.Right}
        type="source"
      />
      {isEditing ? (
        <MindmapLabelEditor
          label={topic.label}
          topicId={id}
          onCommit={(label) => {
            data.onCommitLabel(id, label);
          }}
          onEnd={data.onEndEdit}
        />
      ) : (
        <span className="mindmap-topic-label" style={{ width: toMindmapTextWidth(topic.label) }}>
          {topic.label}
        </span>
      )}
    </div>
  );
}
