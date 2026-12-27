import { useReactFlow, type ReactFlowInstance } from "@xyflow/react";
import { useLayoutEffect } from "react";
import type { FlowCanvasElement } from "./flow-canvas-types";
import type { FlowCanvasEdge } from "./flow-edge";

const nothingToShow = undefined;

type CanvasInstanceProps = {
  readonly onReady: (instance: ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge>) => void;
};

/**
 * 図を操作する窓口を、図が画面に出る前に渡す。ReactFlow の中に置く。
 * onInit は図が出たあとに呼ばれるので、それまでに箱の上で離した線がつながらない。
 */
export function CanvasInstance({ onReady }: CanvasInstanceProps) {
  const instance = useReactFlow<FlowCanvasElement, FlowCanvasEdge>();
  useLayoutEffect(() => {
    onReady(instance);
  }, [instance, onReady]);
  return nothingToShow;
}
