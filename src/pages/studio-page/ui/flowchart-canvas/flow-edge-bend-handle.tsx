import type { ComponentProps, SyntheticEvent } from "react";
import { t } from "../../../../shared/lib/i18n";
import type { FlowPoint } from "../../../../entities/flowchart";

type FlowEdgeBendHandleProps = Pick<
  ComponentProps<"button">,
  "onDoubleClick" | "onPointerCancel" | "onPointerDown" | "onPointerMove" | "onPointerUp"
> & { readonly edgeId: string; readonly point: FlowPoint };

/** 選んだ線の真ん中に出す、線を曲げるつまみ。 */
export function FlowEdgeBendHandle({ edgeId, point, ...handlers }: FlowEdgeBendHandleProps) {
  return (
    <button
      aria-label={t("矢印を曲げる")}
      className="flow-edge-bend-handle nodrag nopan"
      data-edge-bend={edgeId}
      style={{ transform: `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)` }}
      title={t("ドラッグで曲げる。ダブルクリックで自動の形に戻す")}
      type="button"
      onClick={stopEvent}
      onMouseDown={stopEvent}
      {...handlers}
    />
  );
}

function stopEvent(event: SyntheticEvent) {
  event.stopPropagation();
}
