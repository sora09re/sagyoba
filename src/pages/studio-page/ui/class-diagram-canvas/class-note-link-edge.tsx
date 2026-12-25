import { BaseEdge, type EdgeProps } from "@xyflow/react";
import { useFloatingEdgeRoute } from "../flowchart-canvas/use-floating-edge-route";
import type { ClassNoteLinkEdge as ClassNoteLinkEdgeType } from "./class-canvas-types";

const noEdge = undefined;

/** 付箋と付け先のクラスをつなぐ点線。関係ではないので、印もラベルも付けない。 */
export function ClassNoteLinkEdge({ id, source, target }: EdgeProps<ClassNoteLinkEdgeType>) {
  const route = useFloatingEdgeRoute(source, target, 0, "class-node");
  if (route === undefined) return noEdge;
  return <BaseEdge id={id} interactionWidth={18} path={route.path} style={linkStyle} />;
}

const linkStyle = {
  stroke: "var(--sequence-note-stroke)",
  strokeDasharray: "3 4",
  strokeWidth: 1.6,
} as const;
