import type { ConnectionLineComponentProps } from "@xyflow/react";
import { useId } from "react";
import type { FlowCanvasElement } from "./flow-canvas-types";
import { FlowEdgeMarkerDefinitions } from "./flow-edge-markers";
import { toFlowEdgeMarkerUrls, toStableSvgId } from "../canvas-common/flow-edge-marker-utils";
import { useConnectionRoute } from "../canvas-common/use-floating-edge-route";

/** 線を引いている途中に出す線。つないだ後の線と同じ形と矢印で見せる。 */
export function FlowConnectionLine({
  connectionLineStyle,
  fromNode,
  toNode,
  toX,
  toY,
}: ConnectionLineComponentProps<FlowCanvasElement>) {
  const markerIdPrefix = `flow-connection-${toStableSvgId(useId())}`;
  const route = useConnectionRoute(fromNode, toNode, { x: toX, y: toY });

  return (
    <>
      <FlowEdgeMarkerDefinitions color="var(--app-accent)" idPrefix={markerIdPrefix} />
      <path
        className="react-flow__connection-path"
        d={route?.path}
        fill="none"
        markerEnd={toFlowEdgeMarkerUrls("normal-arrow", markerIdPrefix).markerEnd}
        style={connectionLineStyle}
      />
    </>
  );
}
