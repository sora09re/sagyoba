import { t } from "../../../../shared/lib/i18n";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { use, useEffect, useRef, useState } from "react";
import {
  resolveFlowchartNodeColor,
  resolveFlowchartNodeKind,
  resolveNodeShape,
  toC4NodeText,
  type C4NodeText,
  type FlowchartNodeColor,
  type FlowchartNodeKind,
  type NodeShape,
} from "../../../../entities/flowchart";
import { commitOnEnter } from "../common/inline-input-keyboard";
import { LabelTextarea } from "../common/label-textarea";
import { toLineCount } from "../common/line-count";
import { FlowCanvasEditableContext } from "./flow-canvas-editable-context";
import { FlowChangeHighlightContext } from "./flow-change-highlight-context";
import { NodeShapeFrame } from "./flow-node-shape-frame";

declare module "react" {
  interface CSSProperties {
    readonly "--node-color-fill"?: string;
    readonly "--node-color-stroke"?: string;
    readonly "--node-color-text"?: string;
  }
}

type FlowNodeData = Record<string, unknown> & {
  readonly color?: FlowchartNodeColor;
  readonly description?: string;
  readonly isEditing: boolean;
  readonly kind?: FlowchartNodeKind;
  readonly label: string;
  readonly onBeginEdit: (nodeId: string) => void;
  readonly onCancelEdit: () => void;
  readonly onCommitLabel: (nodeId: string, label: string) => void;
  readonly shape: NodeShape;
  readonly technology?: string;
};

export type FlowCanvasNode = Node<FlowNodeData, "flow-node">;

export function FlowNode({ data, dragging, height, id, selected }: NodeProps<FlowCanvasNode>) {
  const nodeShape = resolveNodeShape(data.shape);
  const c4Text = toC4NodeText(data);
  const editable = use(FlowCanvasEditableContext);
  const isFileChanged = use(FlowChangeHighlightContext).nodeIds.includes(id);
  const color = resolveFlowchartNodeColor(data.color);
  const className = [
    getFlowNodeClassName(data.shape, data.kind, dragging, selected),
    ...(color === undefined ? [] : ["flow-node-colored"]),
    ...(isFileChanged ? ["flow-file-changed"] : []),
  ].join(" ");

  return (
    <div
      className={className}
      style={
        color && {
          "--node-color-fill": color.fill,
          "--node-color-stroke": color.stroke,
          "--node-color-text": color.text,
        }
      }
      onDoubleClick={(event) => {
        event.stopPropagation();
        if (editable) data.onBeginEdit(id);
      }}
    >
      <NodeShapeFrame nodeHeight={height} shape={nodeShape.id} />
      <ConnectionHandles />
      {data.isEditing ? (
        <NodeLabelEditor
          label={data.label}
          onCancel={data.onCancelEdit}
          onCommit={(label) => {
            data.onCommitLabel(id, label);
          }}
        />
      ) : (
        <FlowNodeLabel c4Text={c4Text} label={data.label} />
      )}
    </div>
  );
}

function FlowNodeLabel({
  c4Text,
  label,
}: {
  readonly c4Text: C4NodeText | undefined;
  readonly label: string;
}) {
  if (c4Text === undefined) {
    return <span>{label}</span>;
  }

  return (
    <span className="flow-node-c4-text">
      <span className="flow-node-c4-name">{c4Text.name}</span>
      {c4Text.typeLine !== "" && <span className="flow-node-c4-type">{c4Text.typeLine}</span>}
      {c4Text.description !== "" && (
        <span className="flow-node-c4-description">{c4Text.description}</span>
      )}
    </span>
  );
}

/** 線をつなぐ点。どちらから引いても、引き始めた箱から離した箱へ矢印が向くよう、両方を source にする。 */
function ConnectionHandles() {
  return (
    <>
      <Handle className="flow-handle" id="left" type="source" position={Position.Left} />
      <Handle className="flow-handle" id="right" type="source" position={Position.Right} />
    </>
  );
}

function NodeLabelEditor({
  label,
  onCancel,
  onCommit,
}: {
  readonly label: string;
  readonly onCancel: () => void;
  readonly onCommit: (label: string) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isComposingRef = useRef(false);
  const [draftState, setDraftState] = useState({
    initialLabel: label,
    label,
  });
  const draftLabel = draftState.initialLabel === label ? draftState.label : label;

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  return (
    <LabelTextarea
      ref={textareaRef}
      aria-label={t("ノードのタイトル")}
      className="flow-node-input nodrag nopan"
      lineCount={toLineCount(draftLabel)}
      value={draftLabel}
      onBlur={() => {
        onCommit(draftLabel);
      }}
      onChange={(event) => {
        setDraftState({ initialLabel: label, label: event.target.value });
      }}
      onCompositionEnd={(event) => {
        isComposingRef.current = false;
        setDraftState({ initialLabel: label, label: event.currentTarget.value });
      }}
      onCompositionStart={() => {
        isComposingRef.current = true;
      }}
      onKeyDown={(event) => {
        commitOnEnter(event, isComposingRef.current);

        if (event.key === "Escape") {
          onCancel();
        }
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    />
  );
}

function getFlowNodeClassName(
  shape: NodeShape,
  kind: FlowchartNodeKind | undefined,
  dragging: boolean | undefined,
  selected: boolean | undefined,
): string {
  const classNames = ["flow-node", resolveNodeShape(shape).cssClassName];

  if (kind !== undefined) {
    const nodeKind = resolveFlowchartNodeKind(kind);

    if (nodeKind !== undefined) {
      classNames.push("flow-node-c4", nodeKind.cssClassName);
    }
  }

  if (dragging === true) {
    classNames.push("flow-node-dragging");
  }

  if (selected === true) {
    classNames.push("flow-node-selected");
  }

  return classNames.join(" ");
}
