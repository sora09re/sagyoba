import type { FlowchartDiagram } from "@/entities/flowchart";
import type { GroupCanvasActions } from "./use-canvas-groups";

const noGroupedDiagram: FlowchartDiagram | undefined = undefined;

/** グループ操作を使わないブラウザテスト向けの、何もしない操作。 */
export const noopGroupActions: GroupCanvasActions = {
  onChangeGroupLabel: () => {},
  onGroupNodes: () => Promise.resolve(noGroupedDiagram),
  onMoveNodesToGroup: () => {},
  onRemoveNodesFromGroup: () => {},
  onSelectGroup: () => {},
};

/** パスの長さの半分の点の、画面上の位置。 */
export function toPathMidpointOnScreen(element: Element): {
  readonly x: number;
  readonly y: number;
} {
  if (!(element instanceof SVGPathElement)) {
    throw new TypeError("Expected an SVG path");
  }

  const point = element.getPointAtLength(element.getTotalLength() / 2);
  const screenPoint = point.matrixTransform(element.getScreenCTM() ?? undefined);

  return { x: screenPoint.x, y: screenPoint.y };
}
