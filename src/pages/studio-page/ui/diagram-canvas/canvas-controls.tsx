import { Controls, useReactFlow, useStore } from "@xyflow/react";
import { use, useLayoutEffect, useRef } from "react";
import { canvasFitOptions } from "./canvas-fit";
import { SplitContext } from "../pane-chrome/split-context";

/**
 * 拡大・縮小と全体の表示。ReactFlow の中に置く。
 * パネルの開閉などでキャンバスの幅が変わっても、見ていた所を真ん中に保つ。
 * 左右に並べたり、やめたりしたときは幅が大きく変わるので、全体を表示し直す。
 */
export function CanvasControls() {
  const width = useStore((state) => state.width);
  const previousWidthRef = useRef(width);
  const isSplit = use(SplitContext);
  const fittedSplitRef = useRef(isSplit);
  const { fitView, getViewport, setViewport } = useReactFlow();

  useLayoutEffect(() => {
    const previous = previousWidthRef.current;
    previousWidthRef.current = width;
    // はじめて大きさが決まったときは、全体の表示に任せる。
    if (previous === 0 || width === 0 || previous === width) return;
    if (fittedSplitRef.current !== isSplit) {
      fittedSplitRef.current = isSplit;
      void fitView(canvasFitOptions);
      return;
    }
    const viewport = getViewport();
    void setViewport({ ...viewport, x: viewport.x + (width - previous) / 2 });
  }, [fitView, getViewport, isSplit, setViewport, width]);

  return <Controls fitViewOptions={canvasFitOptions} />;
}
