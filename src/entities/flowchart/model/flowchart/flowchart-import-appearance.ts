import { t } from "../../../../shared/lib/i18n";
import { findNodeColorByStyles } from "./flowchart-node-colors";
import { isC4Mode } from "./flowchart-node-kinds";
import { flowchartNodeShapes } from "./flowchart-shapes";
import type { FlowchartMode, FlowchartNodeColor, NodeShape } from "../studio-file/types";

const legacyShapes: Readonly<Record<string, NodeShape>> = {
  square: "process",
  round: "event",
  diamond: "decision",
  hexagon: "hexagon",
  subroutine: "subprocess",
  cylinder: "database",
  lean_right: "data",
  lean_left: "data-left",
  trapezoid: "manual-operation",
  inv_trapezoid: "manual-input",
};

export function toImportedNodeShape(type: string | undefined): NodeShape {
  if (type === undefined) return "process";
  const shape =
    flowchartNodeShapes.find(
      (candidate) => candidate.mermaidShape === type || candidate.id === type,
    )?.id ?? legacyShapes[type];
  if (shape === undefined) throw new Error(t("未対応のノード形状です: {0}", type));
  return shape;
}

/** 選べる色と同じ style なら、選んだ色として読む。C4 の図では、色が要素の種類を表すので読まない。 */
export function toImportedNodeColor(
  styles: readonly string[],
  mode: FlowchartMode,
): FlowchartNodeColor | undefined {
  return isC4Mode(mode) ? undefined : findNodeColorByStyles(styles);
}
