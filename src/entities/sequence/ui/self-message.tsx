import { resolveSequenceArrowType } from "../model/sequence-arrow-types";
import type { SequenceDiagram } from "../model/sequence-diagram-types";
import {
  selfMessageLabelInset,
  selfMessageLoopHeight,
  selfMessageWidth,
} from "./sequence-canvas-geometry";
import { EndpointHandle } from "./sequence-endpoint-handle";
import { toSequenceMarkerEnd } from "./sequence-marker-utils";
import { SequenceMessageFrame } from "./sequence-message-frame";
import type { SequenceCanvasPointerHandlers } from "./sequence-message-types";

/** 自分あてのメッセージ。生命線から右へ出て戻る線の上に、左寄せで文字を書く。 */
export function SelfMessage({
  handlers,
  isSelected,
  message,
  x,
  y,
}: {
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly isSelected: boolean;
  readonly message: SequenceDiagram["messages"][number];
  readonly x: number;
  readonly y: number;
}) {
  const endY = y + selfMessageLoopHeight;
  const arrowType = resolveSequenceArrowType(message.type);
  const markerEnd = toSequenceMarkerEnd(arrowType.canvasStyle.marker);
  const path = [
    `M ${x} ${y}`,
    `h ${selfMessageWidth}`,
    `v ${endY - y}`,
    `h ${-selfMessageWidth}`,
  ].join(" ");

  return (
    <SequenceMessageFrame
      className="sequence-message-self"
      handlers={handlers}
      isDotted={arrowType.canvasStyle.isDotted}
      isSelected={isSelected}
      label={message.label}
      labelAnchor="start"
      labelX={x + selfMessageLabelInset}
      labelY={y - 10}
      messageId={message.id}
      type={message.type}
    >
      <path className="sequence-message-hit" d={path} />
      <path d={path} markerEnd={markerEnd} />
      <EndpointHandle
        endpoint="from"
        messageId={message.id}
        x={x}
        y={y}
        onBeginEndpointDrag={handlers.onBeginEndpointDrag}
      />
      <EndpointHandle
        endpoint="to"
        messageId={message.id}
        x={x}
        y={endY}
        onBeginEndpointDrag={handlers.onBeginEndpointDrag}
      />
    </SequenceMessageFrame>
  );
}
