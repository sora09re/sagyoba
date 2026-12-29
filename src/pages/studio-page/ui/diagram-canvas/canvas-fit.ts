import type { FitViewOptions } from "@xyflow/react";

/** 図の全体を映すときの余白。下は、重ねて置いた道具箱に図が隠れないように広く空ける。 */
export const canvasFitOptions = {
  maxZoom: 1.25,
  padding: { bottom: "88px", left: "56px", right: "32px", top: "40px" },
} as const satisfies FitViewOptions;

/** どこまで小さくできるか。大きな図でも、全体が映るようにする。 */
export const canvasMinZoom = 0.2;

type FittableCanvas = { readonly fitView: (options?: FitViewOptions) => Promise<boolean> };

/**
 * 図の全体が映るように、なめらかに動かす。
 * 動いている途中でスクロールすると、React Flow は終わりを知らせない。待つと先へ進めなくなるので、終わりは返さない。
 */
export function fitCanvas(canvas: FittableCanvas | undefined): void {
  void canvas?.fitView({ ...canvasFitOptions, duration: 200 });
}
