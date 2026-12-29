import { toEditorSide } from "./flow-edge-bend";
import type { FlowEdgeRoute } from "../../../../shared/ui/canvas";
import type { FlowPoint } from "./flow-node-geometry";
import { toLabelAnchor } from "../canvas-common/use-floating-edge-route";

/** 名前の欄を、曲げるつまみに重ならないように離す幅。 */
const editorGap = 16;

/** 線の名前を置く所。movedPoint は、ほかの名前や箱を避けてずらした所。 */
export function toLabelTransform(route: FlowEdgeRoute, movedPoint: FlowPoint | undefined): string {
  const { x, y } = movedPoint ?? route.labelPoint;
  return `translate(${x}px, ${y}px) ${toLabelAnchor(route.labelSide)}`;
}

/** つまみが出ているあいだ、名前の欄を置く所。 */
export function toBendingLabelTransform(route: FlowEdgeRoute): string {
  const { x, y } = route.labelPoint;
  return `translate(${x}px, ${y}px) ${toLabelAnchor(toEditorSide(route), editorGap)}`;
}
