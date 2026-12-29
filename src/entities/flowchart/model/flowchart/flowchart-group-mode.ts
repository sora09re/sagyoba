import { canFlowchartModeHaveGroups } from "./flowchart-node-kinds";
import type { FlowchartDiagram } from "../studio-file/types";

/**
 * グループを使えないモード（システムコンテキスト図）の図から、グループとノードの所属を外す。
 * Mermaid から読み込んだ図に使う。
 */
export function removeDisallowedGroups(diagram: FlowchartDiagram): FlowchartDiagram {
  if (canFlowchartModeHaveGroups(diagram.mode) || (diagram.groups ?? []).length === 0) {
    return diagram;
  }

  const groupIds = new Set((diagram.groups ?? []).map((group) => group.id));

  return {
    ...diagram,
    groups: [],
    nodes: diagram.nodes.map(({ groupId: _groupId, ...node }) => node),
    edges: diagram.edges.filter(
      (edge) =>
        !(edge.from.type === "group" && groupIds.has(edge.from.id)) &&
        !(edge.to.type === "group" && groupIds.has(edge.to.id)),
    ),
  };
}
