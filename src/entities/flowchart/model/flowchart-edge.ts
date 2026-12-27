import { createAvailableId } from "../../../shared/lib/available-id";
import { getNextOrder } from "../../../shared/lib/ordered-items";
import { isKnownEdgeEndpoint } from "./flowchart-edge-endpoint";
import type { EdgeType, FlowchartDiagram, FlowchartEdgeBend, FlowchartEdgeEndpoint } from "./types";

type UpdateEdgeInput = {
  readonly edgeId: string;
  readonly from?: FlowchartEdgeEndpoint;
  readonly label?: string;
  readonly technology?: string;
  readonly to?: FlowchartEdgeEndpoint;
  readonly type?: EdgeType;
};

export function updateEdge(diagram: FlowchartDiagram, input: UpdateEdgeInput): FlowchartDiagram {
  return {
    ...diagram,
    edges: diagram.edges.map((edge) => {
      if (edge.id !== input.edgeId) {
        return edge;
      }

      return updateEdgeEndpointFields(diagram, edge, input);
    }),
  };
}

/** 線を曲げる。undefined なら、自動の形に戻す。 */
export function bendEdge(
  diagram: FlowchartDiagram,
  input: { readonly bend: FlowchartEdgeBend | undefined; readonly edgeId: string },
): FlowchartDiagram {
  const target = diagram.edges.find((edge) => edge.id === input.edgeId);
  if (target === undefined || target.bend === input.bend) return diagram;

  return {
    ...diagram,
    edges: diagram.edges.map((edge) =>
      edge.id === input.edgeId ? { ...edge, bend: input.bend } : edge,
    ),
  };
}

export function addEdge(
  diagram: FlowchartDiagram,
  { from, to }: { readonly from: FlowchartEdgeEndpoint; readonly to: FlowchartEdgeEndpoint },
): FlowchartDiagram {
  if (!isKnownEdgeEndpoint(diagram, from) || !isKnownEdgeEndpoint(diagram, to)) {
    return diagram;
  }

  return {
    ...diagram,
    edges: [
      ...diagram.edges,
      {
        id: createAvailableId(
          "edge",
          diagram.edges.map((edge) => edge.id),
        ),
        from,
        label: "",
        order: getNextOrder(diagram.edges),
        to,
        type: "normal-arrow",
      },
    ],
  };
}

function updateEdgeEndpointFields(
  diagram: FlowchartDiagram,
  edge: FlowchartDiagram["edges"][number],
  input: UpdateEdgeInput,
): FlowchartDiagram["edges"][number] {
  const from = toKnownEndpoint(diagram, input.from);
  const to = toKnownEndpoint(diagram, input.to);

  return {
    ...edge,
    // 曲げ方は両端の箱に合わせたものなので、つなぐ相手を変えたら自動の形に戻す。
    bend: from === undefined && to === undefined ? edge.bend : undefined,
    from: from ?? edge.from,
    label: input.label ?? edge.label,
    technology: input.technology ?? edge.technology,
    to: to ?? edge.to,
    type: input.type ?? edge.type,
  };
}

function toKnownEndpoint(
  diagram: FlowchartDiagram,
  endpoint: FlowchartEdgeEndpoint | undefined,
): FlowchartEdgeEndpoint | undefined {
  return endpoint !== undefined && isKnownEdgeEndpoint(diagram, endpoint) ? endpoint : undefined;
}
