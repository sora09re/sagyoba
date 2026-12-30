import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { MindmapCanvasNode } from "./mindmap-canvas-types";
import { MindmapLabelEditor } from "./mindmap-label-editor";
import { MindmapTopicFrame } from "./mindmap-topic-frame";

declare module "react" {
  interface CSSProperties {
    readonly "--mindmap-topic-fill"?: string;
    readonly "--mindmap-topic-text"?: string;
  }
}

export function MindmapTopicNode({ data, dragging, id, selected }: NodeProps<MindmapCanvasNode>) {
  const { color, dropSide, isEditing, textWidth, topic } = data;
  const hasChildren = topic.children.length > 0;
  const classNames = ["mindmap-topic", selected && "is-selected", dragging && "is-dragging"];

  return (
    <div
      className={classNames.filter(Boolean).join(" ")}
      data-drop-side={dropSide}
      data-mindmap-topic-id={id}
      data-open-right={hasChildren ? undefined : ""}
      data-depth={data.depth}
      data-shape={topic.shape}
      style={{ "--mindmap-topic-fill": color?.fill, "--mindmap-topic-text": color?.text }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        data.onBeginEdit(id);
      }}
    >
      <MindmapTopicFrame shape={topic.shape} />
      <Handle
        className="mindmap-handle"
        isConnectable={false}
        position={Position.Left}
        type="target"
      />
      <Handle
        className="mindmap-handle"
        isConnectable={false}
        position={Position.Right}
        type="source"
      />
      {hasChildren && <span aria-hidden="true" className="mindmap-children-dot" />}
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
        <span className="mindmap-topic-label" style={{ width: textWidth }}>
          {topic.label}
        </span>
      )}
    </div>
  );
}
