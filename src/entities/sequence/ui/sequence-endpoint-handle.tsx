import type { PointerEvent } from "react";

type BeginEndpointDrag = (
  event: PointerEvent<SVGCircleElement>,
  messageId: string,
  endpoint: "from" | "to",
) => void;

export function EndpointHandle({
  endpoint,
  messageId,
  x,
  y,
  onBeginEndpointDrag,
}: {
  readonly endpoint: "from" | "to";
  readonly messageId: string;
  readonly x: number;
  readonly y: number;
  readonly onBeginEndpointDrag: BeginEndpointDrag;
}) {
  return (
    <circle
      className="sequence-message-endpoint"
      cx={x}
      cy={y}
      r="7"
      onPointerDown={(event) => {
        event.preventDefault();
        // メッセージ全体の上下のドラッグ（並べ替え）を始めない。
        event.stopPropagation();
        onBeginEndpointDrag(event, messageId, endpoint);
      }}
    />
  );
}
