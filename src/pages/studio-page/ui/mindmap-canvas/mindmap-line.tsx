import { BaseEdge, type EdgeProps } from "@xyflow/react";

const levelStretch = 12;

export function MindmapLine({ id, sourceX, sourceY, style, targetX, targetY }: EdgeProps) {
  const stretch = targetX < sourceX ? -levelStretch : levelStretch;
  const curveStart = sourceX + stretch;
  const curveEnd = targetX - stretch;
  const middle = (curveStart + curveEnd) / 2;
  const path = `M ${sourceX},${sourceY} H ${curveStart} C ${middle},${sourceY} ${middle},${targetY} ${curveEnd},${targetY} H ${targetX}`;
  return <BaseEdge id={id} interactionWidth={0} path={path} style={style} />;
}
