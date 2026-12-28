import { ConnectionMode, type ReactFlowProps } from "@xyflow/react";
import { canvasAriaLabels } from "./canvas-aria-labels";
import { canvasFitOptions, canvasMinZoom } from "./canvas-fit";

/** React Flow は null でキーを無効にする。削除は図の側で行うので、React Flow の削除キーは使わない。 */
// oxlint-disable-next-line unicorn/no-null
export const disabledReactFlowKey = null;

/** どのキャンバスでも同じ、ReactFlow の見せ方と操作。 */
export const canvasViewProps = {
  ariaLabelConfig: canvasAriaLabels,
  connectionLineContainerStyle: { zIndex: 1_100 },
  connectionLineStyle: {
    stroke: "var(--app-accent)",
    strokeDasharray: "6 4",
    strokeLinecap: "round",
    strokeWidth: 2.4,
  },
  connectionMode: ConnectionMode.Loose,
  // 削除は Delete キーの処理で図から行う。React Flow が自分の一覧だけから消すと、図とずれる。
  deleteKeyCode: disabledReactFlowKey,
  fitView: true,
  fitViewOptions: canvasFitOptions,
  minZoom: canvasMinZoom,
  multiSelectionKeyCode: ["Shift", "Meta", "Control"],
} satisfies ReactFlowProps;
