import { t } from "../../../shared/lib/i18n";
import type { ReactNode } from "react";
import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import { toConnectPreview } from "./sequence-canvas-drag";
import type {
  ConnectDragState,
  SequenceCanvasMetrics,
  SequenceNoteBox,
} from "./sequence-canvas-geometry";
import { SequenceLifelines, SequenceMessages, SequenceParticipants } from "./sequence-canvas-svg";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import type { ItemDropPreview } from "./sequence-canvas-drop";
import { SequenceExtensionOverlay, SequenceFragmentLayer } from "./sequence-extension-overlay";
import { SequenceMarkers } from "./sequence-markers";
import type { useSequenceCanvasInteraction } from "./use-sequence-canvas-interaction";

/** シーケンス図の SVG。背景をクリックすると選択を外す。 */
export function SequenceSvg({
  diagram,
  extensions,
  interaction,
  messages,
  metrics,
  participants,
  timelineLayout,
}: {
  readonly diagram: SequenceDiagram;
  readonly extensions: NonNullable<SequenceDiagram["extensions"]>;
  readonly interaction: Interaction;
  readonly messages: readonly SequenceDiagram["messages"][number][];
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly SequenceDiagram["participants"][number][];
  readonly timelineLayout: SequenceTimelineLayout;
}) {
  const common = { handlers: interaction.handlers, metrics, participants };
  const draggingId = toDraggingId(interaction);

  return (
    <svg
      className={toSvgClassName(interaction, draggingId)}
      height={metrics.height}
      viewBox={`0 0 ${metrics.width} ${metrics.height}`}
      width={metrics.width}
      {...interaction.svgPointerHandlers}
    >
      <title>{t("{0} のシーケンス図", diagram.title)}</title>
      <SequenceMarkers />
      <rect
        className="sequence-canvas-background"
        height={metrics.height}
        width={metrics.width}
        onClick={() => {
          interaction.select();
        }}
      />
      <DraggingStyle draggingId={draggingId} />
      <SequenceFragmentLayer
        dropTargetId={toDropTargetId(interaction.itemDrop)}
        handlers={interaction.handlers}
        metrics={metrics}
        selection={interaction.selectedItems}
      />
      <SequenceLifelines {...common} />
      <SequenceExtensionOverlay
        {...common}
        extensions={extensions}
        selection={interaction.selectedItems}
        timelineLayout={timelineLayout}
      />
      <SequenceMessages
        {...common}
        endpointDrag={interaction.endpointDrag}
        messages={messages}
        selection={interaction.selectedItems}
        timelineLayout={timelineLayout}
      />
      <SequenceParticipants {...common} placement="top" selection={interaction.selectedItems} />
      <SequenceParticipants {...common} placement="bottom" selection={interaction.selectedItems} />
      <DropIndicator drop={interaction.itemDrop} />
      <NoteGhost box={interaction.noteMove?.box} />
      <ConnectPreview connectDrag={interaction.connectDrag} metrics={metrics} />
    </svg>
  );
}

type Interaction = ReturnType<typeof useSequenceCanvasInteraction>;

function toSvgClassName(interaction: Interaction, draggingId: string | undefined): string {
  return [
    "sequence-diagram-svg",
    interaction.connectDrag === undefined && !interaction.connection.isConnecting
      ? ""
      : "is-connecting",
    draggingId === undefined ? "" : "is-dragging-item",
  ]
    .filter((name) => name !== "")
    .join(" ");
}

function toDraggingId(interaction: Interaction): string | undefined {
  return interaction.itemDrop === undefined ? undefined : interaction.itemDrag?.itemId;
}

/** 枠に入るときだけ、入る先の枠を目立たせる。 */
function toDropTargetId(drop: ItemDropPreview | undefined): string | undefined {
  return drop?.hint?.kind === "enter" ? drop.targetFragmentId : undefined;
}

/** ドラッグしているものを薄くする。 */
function DraggingStyle({ draggingId }: { readonly draggingId: string | undefined }): ReactNode {
  return draggingId === undefined ? undefined : (
    <style>{`[data-message-id="${draggingId}"], [data-note-id="${draggingId}"], [data-fragment-id="${draggingId}"] { opacity: 0.4; }`}</style>
  );
}

/** 上下にドラッグしている途中の、離すと置かれる場所の線。 */
function DropIndicator({ drop }: { readonly drop: ItemDropPreview | undefined }): ReactNode {
  return drop === undefined ? undefined : (
    <line
      className="sequence-drop-indicator"
      x1={drop.line.x1}
      x2={drop.line.x2}
      y1={drop.line.y}
      y2={drop.line.y}
    />
  );
}

/** ノートを動かしている途中の、離すと置かれる場所の見本。 */
function NoteGhost({ box }: { readonly box: SequenceNoteBox | undefined }): ReactNode {
  return box === undefined ? undefined : (
    <rect
      className="sequence-note-ghost"
      height={box.height}
      rx={6}
      width={box.width}
      x={box.x}
      y={box.y}
    />
  );
}

/** 生命線からドラッグしている途中の、作られるメッセージの見本。 */
function ConnectPreview({
  connectDrag,
  metrics,
}: {
  readonly connectDrag: ConnectDragState | undefined;
  readonly metrics: SequenceCanvasMetrics;
}): ReactNode {
  if (connectDrag === undefined) {
    return undefined;
  }

  const preview = toConnectPreview(connectDrag, metrics);

  return (
    <line
      className="sequence-connect-preview"
      markerEnd="url(#sequence-arrowhead)"
      x1={preview.fromX}
      x2={preview.toX}
      y1={preview.y}
      y2={preview.y}
    />
  );
}
