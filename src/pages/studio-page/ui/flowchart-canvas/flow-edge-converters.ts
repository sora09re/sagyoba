import type {
  FlowchartDiagram,
  FlowchartEdge,
  FlowchartEdgeEndpoint,
  SelectedElement,
} from "../../../../entities/flowchart";
import {
  resolveEdgeType,
  resolveEdgeEndpoint,
  toEdgeDisplayLines,
} from "../../../../entities/flowchart";
import type { FlowCanvasEdge } from "./flow-canvas-types";
import type { FlowEdgeData } from "./flow-edge";
import { toDiagramParallelEdgeOffsets } from "./flow-edge-routing";
import { toCanvasNodeIdFromFlowchartEndpoint } from "./flow-group-anchor-id";

/** React Flow が線を描くのに要る、つなぐ点の名前。線の端の位置は、点ではなく2つの箱の位置から決める。 */
const handleIds = {
  group: { source: "source-right", target: "source-left" },
  node: { source: "right", target: "left" },
} as const satisfies Record<FlowchartEdgeEndpoint["type"], { source: string; target: string }>;

export function toCanvasEdges({
  diagram,
  onChangeEdgeBend,
  onChangeEdgeLabel,
  onRemoveEdge,
  selectedElement,
}: {
  readonly diagram: FlowchartDiagram;
  readonly onChangeEdgeBend?: FlowEdgeData["onChangeBend"];
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onRemoveEdge: (edgeId: string) => void;
  readonly selectedElement: SelectedElement | undefined;
}): FlowCanvasEdge[] {
  const canvasEdges: FlowCanvasEdge[] = [];
  const parallelOffsets = toDiagramParallelEdgeOffsets(diagram);

  for (const edge of diagram.edges.toSorted((left, right) => left.order - right.order)) {
    const from = resolveEdgeEndpoint(edge, "from");
    const to = resolveEdgeEndpoint(edge, "to");

    const selected = selectedElement?.type === "edge" && selectedElement.id === edge.id;

    canvasEdges.push(
      toCanvasEdge({
        edge,
        from,
        onChangeEdgeBend,
        onChangeEdgeLabel,
        onRemoveEdge,
        parallelOffset: parallelOffsets.get(edge.id) ?? 0,
        selected,
        to,
      }),
    );
  }

  return canvasEdges;
}

function toCanvasEdge({
  edge,
  from,
  onChangeEdgeBend,
  onChangeEdgeLabel,
  onRemoveEdge,
  parallelOffset,
  selected,
  to,
}: {
  readonly edge: FlowchartEdge;
  readonly from: FlowchartEdgeEndpoint;
  readonly onChangeEdgeBend?: FlowEdgeData["onChangeBend"];
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onRemoveEdge: (edgeId: string) => void;
  readonly parallelOffset: number;
  readonly selected: boolean;
  readonly to: FlowchartEdgeEndpoint;
}): FlowCanvasEdge {
  return {
    className: selected ? "flow-edge-selected" : undefined,
    data: {
      bend: edge.bend,
      displayLines: toEdgeDisplayLines(edge),
      edgeType: edge.type,
      label: edge.label,
      onChangeBend: onChangeEdgeBend,
      onChangeLabel: onChangeEdgeLabel,
      onRemove: onRemoveEdge,
      parallelOffset,
    },
    id: edge.id,
    selected,
    source: toCanvasNodeIdFromFlowchartEndpoint(from),
    sourceHandle: handleIds[from.type].source,
    style: toEdgeStyle(edge.type, selected),
    target: toCanvasNodeIdFromFlowchartEndpoint(to),
    targetHandle: handleIds[to.type].target,
    type: "flow-edge",
    zIndex: selected ? 10 : 0,
  };
}

function toEdgeStyle(edgeType: FlowchartDiagram["edges"][number]["type"], selected: boolean) {
  const edgeTypeDefinition = resolveEdgeType(edgeType);
  const opacity = edgeTypeDefinition.canvasStyle.isHidden === true ? 0.28 : 1;

  return {
    stroke: selected ? "var(--app-accent)" : "var(--app-text)",
    opacity,
    strokeDasharray: edgeTypeDefinition.canvasStyle.dasharray,
    strokeWidth: selected
      ? Math.max(2.6, edgeTypeDefinition.canvasStyle.strokeWidth + 0.8)
      : edgeTypeDefinition.canvasStyle.strokeWidth,
  };
}
