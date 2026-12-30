import { toReactFlowImageSource } from "../diagram-canvas/diagram-image-export";

/**
 * フローチャートの画像の入力。範囲はノード、線、線のラベル、グループの枠で決める。
 * グループの接続点、線の編集欄は入れない。
 */
export function toFlowchartImageSource(canvas: HTMLElement | null) {
  return toReactFlowImageSource(canvas, {
    excludes: [".react-flow__node-flow-group-anchor", ".flow-edge-editor"],
    items: [".react-flow__node-flow-node", ".flow-edge-label", "[data-group-id]"],
  });
}
