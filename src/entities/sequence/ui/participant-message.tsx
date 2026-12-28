import { resolveSequenceArrowType } from "../model/sequence-arrow-types";
import type { SequenceDiagram } from "../model/sequence-diagram-types";
import { EndpointHandle } from "./sequence-endpoint-handle";
import { toSequenceMarkerEnd, toSequenceMarkerStart } from "./sequence-marker-utils";
import { SequenceMessageFrame } from "./sequence-message-frame";
import type { SequenceCanvasPointerHandlers } from "./sequence-message-types";

/** 参加者から別の参加者へのメッセージ。線の上に文字を書く。 */
export function ParticipantMessage({
  fromX,
  handlers,
  isSelected,
  message,
  toX,
  y,
}: {
  readonly fromX: number;
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly isSelected: boolean;
  readonly message: SequenceDiagram["messages"][number];
  readonly toX: number;
  readonly y: number;
}) {
  const arrowType = resolveSequenceArrowType(message.type);
  const markerStart = toSequenceMarkerStart(arrowType.canvasStyle.marker);
  const markerEnd = toSequenceMarkerEnd(arrowType.canvasStyle.marker);

  return (
    <SequenceMessageFrame
      handlers={handlers}
      isDotted={arrowType.canvasStyle.isDotted}
      isSelected={isSelected}
      label={message.label}
      labelX={(fromX + toX) / 2}
      labelY={y - 10}
      messageId={message.id}
      type={message.type}
    >
      <line className="sequence-message-hit" x1={fromX} x2={toX} y1={y} y2={y} />
      <line markerEnd={markerEnd} markerStart={markerStart} x1={fromX} x2={toX} y1={y} y2={y} />
      <EndpointHandle
        endpoint="from"
        messageId={message.id}
        x={fromX}
        y={y}
        onBeginEndpointDrag={handlers.onBeginEndpointDrag}
      />
      <EndpointHandle
        endpoint="to"
        messageId={message.id}
        x={toX}
        y={y}
        onBeginEndpointDrag={handlers.onBeginEndpointDrag}
      />
    </SequenceMessageFrame>
  );
}
