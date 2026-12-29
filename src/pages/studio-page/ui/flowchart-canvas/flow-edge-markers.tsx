import { toFlowEdgeMarkerId } from "../canvas-common/flow-edge-marker-utils";

type FlowEdgeMarkerDefinitionsProps = {
  readonly color: string;
  readonly idPrefix: string;
};

export function FlowEdgeMarkerDefinitions({ color, idPrefix }: FlowEdgeMarkerDefinitionsProps) {
  return (
    <defs>
      <marker
        id={toFlowEdgeMarkerId(idPrefix, "arrow")}
        markerHeight="10"
        markerUnits="userSpaceOnUse"
        markerWidth="10"
        orient="auto-start-reverse"
        refX="9"
        refY="5"
        viewBox="0 0 10 10"
      >
        <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
      </marker>
      <marker
        id={toFlowEdgeMarkerId(idPrefix, "circle")}
        markerHeight="12"
        markerUnits="userSpaceOnUse"
        markerWidth="12"
        orient="auto"
        refX="5"
        refY="5"
        viewBox="0 0 10 10"
      >
        <circle cx="5" cy="5" fill="var(--app-panel-bg)" r="3.2" stroke={color} strokeWidth="1.8" />
      </marker>
      <marker
        id={toFlowEdgeMarkerId(idPrefix, "cross")}
        markerHeight="12"
        markerUnits="userSpaceOnUse"
        markerWidth="12"
        orient="auto"
        refX="5"
        refY="5"
        viewBox="0 0 10 10"
      >
        <path
          d="M 2 2 L 8 8 M 8 2 L 2 8"
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeWidth="1.8"
        />
      </marker>
    </defs>
  );
}
