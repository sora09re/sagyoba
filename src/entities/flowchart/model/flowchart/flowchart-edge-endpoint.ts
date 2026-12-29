import type { FlowchartDiagram, FlowchartEdgeEndpoint } from "../studio-file/types";

export type FlowchartEdgeEndpointSide = "from" | "to";

export function isKnownEdgeEndpoint(
  diagram: FlowchartDiagram,
  endpoint: FlowchartEdgeEndpoint,
): boolean {
  if (endpoint.type === "node") {
    return diagram.nodes.some((node) => node.id === endpoint.id);
  }

  return (diagram.groups ?? []).some((group) => group.id === endpoint.id);
}

export function isNodeEdgeEndpoint(endpoint: FlowchartEdgeEndpoint): boolean {
  return endpoint.type === "node";
}

export function isSameEdgeEndpoint(
  left: FlowchartEdgeEndpoint,
  right: FlowchartEdgeEndpoint,
): boolean {
  return left.type === right.type && left.id === right.id;
}
