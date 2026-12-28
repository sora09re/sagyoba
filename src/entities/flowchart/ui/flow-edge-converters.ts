import type { FlowchartDiagram, FlowchartEdge, FlowchartEdgeEndpoint } from "../model/types";
import type { SelectedElement } from "../model/selected-element";
import { resolveEdgeType } from "../model/flowchart-edge-types";
import { toEdgeDisplayLines } from "../model/c4-labels";
import { byOrder } from "../../../shared/lib/ordered-items";
import type { FlowCanvasEdge } from "./flow-canvas-types";
import type { FlowEdgeData } from "./flow-edge";
import { toParallelEdgeOffsets } from "../../../shared/ui/canvas";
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
  const parallelOffsets = toParallelEdgeOffsets(
    diagram.edges.toSorted(byOrder).map((edge) => ({
      id: edge.id,
      source: toCanvasNodeIdFromFlowchartEndpoint(edge.from),
      target: toCanvasNodeIdFromFlowchartEndpoint(edge.to),
    })),
  );

  for (const edge of diagram.edges.toSorted(byOrder)) {
    const selected = selectedElement?.type === "edge" && selectedElement.id === edge.id;

    canvasEdges.push(
      toCanvasEdge({
        edge,
        onChangeEdgeBend,
        onChangeEdgeLabel,
        onRemoveEdge,
        parallelOffset: parallelOffsets.get(edge.id) ?? 0,
        selected,
      }),
    );
  }

  return canvasEdges;
}

function toCanvasEdge({
  edge,
  onChangeEdgeBend,
  onChangeEdgeLabel,
  onRemoveEdge,
  parallelOffset,
  selected,
}: {
  readonly edge: FlowchartEdge;
  readonly onChangeEdgeBend?: FlowEdgeData["onChangeBend"];
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onRemoveEdge: (edgeId: string) => void;
  readonly parallelOffset: number;
  readonly selected: boolean;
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
    source: toCanvasNodeIdFromFlowchartEndpoint(edge.from),
    sourceHandle: handleIds[edge.from.type].source,
    style: toEdgeStyle(edge.type, selected),
    target: toCanvasNodeIdFromFlowchartEndpoint(edge.to),
    targetHandle: handleIds[edge.to.type].target,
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
