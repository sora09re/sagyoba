import { type ComponentProps, type RefObject, useState } from "react";
import { SequenceSvg } from "./sequence-canvas-drawing";
import type { SequenceCanvasMetrics } from "./sequence-canvas-geometry";
import { SequenceInlineLayer } from "./sequence-canvas-inline-layer";
import type { InlineLayerProps } from "./sequence-inline-selection";
import { SequencePinnedHeader } from "./sequence-pinned-header";
import { SequenceZoomControls } from "./sequence-zoom-controls";
import { useSequenceZoom } from "./use-sequence-zoom";

/** スクロールする領域。図の SVG に、操作の欄と、上に残す参加者の名前を重ねる。 */
export function SequenceCanvasStage({
  actions,
  isPhone,
  scrollContentRef,
  onAddParticipant,
  ...drawing
}: ComponentProps<typeof SequenceSvg> &
  Pick<InlineLayerProps, "actions" | "isPhone" | "onAddParticipant"> & {
    readonly scrollContentRef: RefObject<HTMLDivElement | null>;
  }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const { diagram, interaction, messages, metrics, participants, timelineLayout } = drawing;
  const { fit, stageRef, zoom, zoomAt } = useSequenceZoom({
    metrics,
    onPinchStart: interaction.svgPointerHandlers.onPointerCancel,
  });
  const inlineLayer = {
    actions,
    diagram,
    drop: interaction.itemDrop,
    dropPointer: interaction.itemDrag?.pointer ?? interaction.noteMove?.pointer,
    editing: interaction.editing,
    isPhone,
    messages,
    metrics,
    notePositionLabel: interaction.noteMove?.positionLabel,
    onAddParticipant,
    onStartEditing: interaction.startEditing,
    onStopEditing: interaction.stopEditing,
    onWrapSelection: interaction.wrapSelection,
    participants,
    selectedItems: interaction.selectedItems,
    selection: interaction.selection,
    timelineLayout,
  };

  return (
    <>
      <div
        ref={stageRef}
        className="sequence-diagram-stage"
        onScroll={(event) => {
          setIsScrolled(event.currentTarget.scrollTop > 0);
        }}
      >
        <div
          ref={scrollContentRef}
          className="sequence-diagram-scroll-content"
          style={toZoomStyle(metrics, zoom)}
        >
          <SequencePinnedHeader
            {...inlineLayer}
            handlers={interaction.handlers}
            isScrolled={isScrolled}
          />
          <SequenceSvg {...drawing} />
          <SequenceInlineLayer {...inlineLayer} />
        </div>
      </div>
      <SequenceZoomControls fit={fit} zoom={zoom} zoomAt={zoomAt} />
    </>
  );
}

/** 縮めたときも、操作の欄と編集欄は読める大きさのままにする（--sequence-shrink で打ち消す）。 */
function toZoomStyle({ height, width }: SequenceCanvasMetrics, zoom: number) {
  return { "--sequence-shrink": Math.min(1, zoom), height, width, zoom };
}
