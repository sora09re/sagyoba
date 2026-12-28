import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

type FlowGroupAnchorData = Record<string, unknown> & {
  readonly label: string;
};

export type FlowGroupAnchorNode = Node<FlowGroupAnchorData, "flow-group-anchor">;

const groupAnchorHandlePositions = [
  { id: "top", orientation: "vertical", position: Position.Top },
  { id: "right", orientation: "horizontal", position: Position.Right },
  { id: "bottom", orientation: "vertical", position: Position.Bottom },
  { id: "left", orientation: "horizontal", position: Position.Left },
] as const;

export function FlowGroupAnchor({ data }: NodeProps<FlowGroupAnchorNode>) {
  return (
    <div aria-label={`Connect group ${data.label}`} className="flow-group-anchor">
      {groupAnchorHandlePositions.map((handle) => (
        <Handle
          className={`flow-handle flow-group-anchor-handle flow-group-anchor-handle-${handle.orientation}`}
          id={`source-${handle.id}`}
          key={`source-${handle.id}`}
          type="source"
          position={handle.position}
        />
      ))}
    </div>
  );
}
