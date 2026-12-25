import { t } from "../../../shared/lib/i18n";
import { resolveSequenceParticipantKind, type SequenceDiagram } from "../../../entities/flowchart";
import {
  type EndpointDragState,
  messageLineY,
  participantCenterX,
  participantTopY,
  participantWidthAt,
  toExtraLinesHeight,
  type SequenceCanvasMetrics,
} from "./sequence-canvas-geometry";
import { toParticipantLabelInsets } from "./sequence-canvas-layout";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { ParticipantMessage } from "./participant-message";
import { SelfMessage } from "./self-message";
import {
  isAdditiveClick,
  isSameSelection,
  type SequenceCanvasPointerHandlers,
  type SequenceCanvasSelection,
} from "./sequence-message-types";
import { SequenceParticipantShape } from "./sequence-participant-shape";
import { SequenceTextLines } from "./sequence-text-lines";

type Participant = SequenceDiagram["participants"][number];

/** 生命線をつかめる幅。 */
const lifelineHitWidth = 18;

export function SequenceLifelines({
  handlers,
  metrics,
  participants,
}: {
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
}) {
  return participants.map((participant, index) => {
    const x = participantCenterX(metrics, index);

    return (
      <g className="sequence-lifeline-group" key={participant.id}>
        <line
          className="sequence-lifeline"
          x1={x}
          x2={x}
          y1={metrics.lifelineStartY}
          y2={metrics.lifelineEndY}
        />
        <rect
          aria-label={t(
            "{0} の生命線（別の生命線へドラッグしてメッセージを作る）",
            participant.label,
          )}
          className="sequence-lifeline-hit"
          data-participant-id={participant.id}
          height={metrics.lifelineEndY - metrics.lifelineStartY}
          width={lifelineHitWidth}
          x={x - lifelineHitWidth / 2}
          y={metrics.lifelineStartY}
          onPointerDown={(event) => {
            if (event.button === 0) {
              handlers.onBeginConnect(event, index);
            }
          }}
        />
      </g>
    );
  });
}

export function SequenceParticipants({
  handlers,
  metrics,
  participants,
  placement,
  selection,
}: {
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
  readonly placement: "bottom" | "top";
  readonly selection: readonly SequenceCanvasSelection[];
}) {
  const y = placement === "top" ? participantTopY : metrics.bottomParticipantY;

  return participants.map((participant, index) => {
    const participantKind = resolveSequenceParticipantKind(participant.kind);
    const width = participantWidthAt(metrics, index);
    const x = participantCenterX(metrics, index) - width / 2;
    const insets = toParticipantLabelInsets(participant);
    const isSelected = isSameSelection(selection, "participant", participant.id);

    return (
      <g
        className={`sequence-participant-node sequence-participant-node-${placement} sequence-participant-kind-${participantKind.id}${isSelected ? " is-selected" : ""}`}
        data-participant-id={participant.id}
        key={`${placement}-${participant.id}`}
        onClick={(event) => {
          event.stopPropagation();
          handlers.onSelect({ id: participant.id, kind: "participant" }, isAdditiveClick(event));
        }}
        onDoubleClick={(event) => {
          event.stopPropagation();
          handlers.onStartEditing({ id: participant.id, kind: "participant" });
        }}
      >
        <SequenceParticipantShape
          height={metrics.participantBoxHeight}
          kind={participantKind.id}
          width={width}
          x={x}
          y={y}
        />
        <text>
          <SequenceTextLines
            lines={participant.label.split("\n")}
            x={x + insets.left + (width - insets.left - insets.right) / 2}
            y={y + metrics.participantBoxHeight / 2 + 5 - toExtraLinesHeight(participant.label) / 2}
          />
        </text>
      </g>
    );
  });
}

export function SequenceMessages({
  endpointDrag,
  handlers,
  metrics,
  messages,
  participants,
  selection,
  timelineLayout,
}: {
  readonly endpointDrag: EndpointDragState | undefined;
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly metrics: SequenceCanvasMetrics;
  readonly messages: readonly SequenceDiagram["messages"][number][];
  readonly participants: readonly Participant[];
  readonly selection: readonly SequenceCanvasSelection[];
  readonly timelineLayout: SequenceTimelineLayout;
}) {
  const participantIndexById = new Map(
    participants.map((participant, index) => [participant.id, index]),
  );

  return messages.map((message, index) => (
    <SequenceMessage
      endpointDrag={endpointDrag?.messageId === message.id ? endpointDrag : undefined}
      handlers={handlers}
      isSelected={isSameSelection(selection, "message", message.id)}
      key={message.id}
      message={message}
      metrics={metrics}
      participantIndexById={participantIndexById}
      rowIndex={timelineLayout.messageRowIndexById.get(message.id) ?? index}
    />
  ));
}

function SequenceMessage({
  endpointDrag,
  handlers,
  isSelected,
  message,
  metrics,
  participantIndexById,
  rowIndex,
}: {
  readonly endpointDrag: EndpointDragState | undefined;
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly isSelected: boolean;
  readonly message: SequenceDiagram["messages"][number];
  readonly metrics: SequenceCanvasMetrics;
  readonly participantIndexById: ReadonlyMap<string, number>;
  readonly rowIndex: number;
}) {
  const position = resolveMessagePosition({
    endpointDrag,
    message,
    metrics,
    participantIndexById,
  });
  const common = {
    handlers,
    isSelected,
    message,
    y: messageLineY(metrics, rowIndex),
  };

  if (position.fromIndex === position.toIndex && endpointDrag === undefined) {
    return <SelfMessage {...common} x={position.fromX} />;
  }

  return <ParticipantMessage {...common} fromX={position.fromX} toX={position.toX} />;
}

function resolveMessagePosition({
  endpointDrag,
  message,
  metrics,
  participantIndexById,
}: {
  readonly endpointDrag: EndpointDragState | undefined;
  readonly message: SequenceDiagram["messages"][number];
  readonly metrics: SequenceCanvasMetrics;
  readonly participantIndexById: ReadonlyMap<string, number>;
}) {
  const fromIndex = participantIndexById.get(message.fromParticipantId) ?? 0;
  const toIndex = participantIndexById.get(message.toParticipantId) ?? fromIndex;

  return {
    fromIndex,
    fromX:
      endpointDrag?.endpoint === "from"
        ? endpointDrag.previewX
        : participantCenterX(metrics, fromIndex),
    toIndex,
    toX:
      endpointDrag?.endpoint === "to"
        ? endpointDrag.previewX
        : participantCenterX(metrics, toIndex),
  };
}
