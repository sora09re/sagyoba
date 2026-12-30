import { useReactFlow, type ReactFlowInstance } from "@xyflow/react";
import { useLayoutEffect } from "react";
import type { FlowCanvasElement } from "./flow-canvas-types";
import type { FlowCanvasEdge } from "./flow-edge";

const nothingToShow = undefined;

type InstanceHandoffBeforePaintProps = {
  readonly onReady: (instance: ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge>) => void;
};

/** onInit は図が出たあとに呼ばれるので、それまでに箱の上で離した線がつながらない。 */
export function InstanceHandoffBeforePaint({ onReady }: InstanceHandoffBeforePaintProps) {
  const instance = useReactFlow<FlowCanvasElement, FlowCanvasEdge>();
  useLayoutEffect(() => {
    onReady(instance);
  }, [instance, onReady]);
  return nothingToShow;
}
