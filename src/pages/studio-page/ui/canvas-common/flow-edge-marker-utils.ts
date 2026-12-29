import type { EdgeType } from "../../../../entities/flowchart";

export type FlowEdgeMarkerKind = "arrow" | "circle" | "cross";

type FlowEdgeMarkerEndpoints = {
  readonly end?: FlowEdgeMarkerKind;
  readonly start?: FlowEdgeMarkerKind;
};

export type FlowEdgeMarkerUrls = {
  readonly markerEnd?: string;
  readonly markerStart?: string;
};

const markerEndpointsByEdgeType: Record<EdgeType, FlowEdgeMarkerEndpoints> = {
  "bidirectional-arrow": { end: "arrow", start: "arrow" },
  "bidirectional-circle": { end: "circle", start: "circle" },
  "bidirectional-cross": { end: "cross", start: "cross" },
  "circle-arrow": { end: "circle" },
  "cross-arrow": { end: "cross" },
  "dotted-arrow": { end: "arrow" },
  "dotted-line": {},
  "invisible-line": {},
  "normal-arrow": { end: "arrow" },
  "normal-line": {},
  "thick-arrow": { end: "arrow" },
  "thick-line": {},
};

export function toFlowEdgeMarkerUrls(edgeType: EdgeType, idPrefix: string): FlowEdgeMarkerUrls {
  const markers = markerEndpointsByEdgeType[edgeType];

  return {
    markerEnd: markers.end === undefined ? undefined : toMarkerUrl(idPrefix, markers.end),
    markerStart: markers.start === undefined ? undefined : toMarkerUrl(idPrefix, markers.start),
  };
}

export function toStableSvgId(input: string): string {
  return input.replaceAll(/[^a-zA-Z0-9_-]/gu, "-");
}

export function toFlowEdgeMarkerId(idPrefix: string, markerKind: FlowEdgeMarkerKind): string {
  return `${idPrefix}-${markerKind}`;
}

function toMarkerUrl(idPrefix: string, markerKind: FlowEdgeMarkerKind): string {
  return `url(#${toFlowEdgeMarkerId(idPrefix, markerKind)})`;
}
