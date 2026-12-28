import { type PointerEvent, useState } from "react";
import { findSequenceNote } from "../model/sequence-extension";
import type { SequenceDiagram } from "../model/sequence-diagram-types";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import {
  captureOnSvg,
  releasePointerCapture,
  toConnectInput,
  updateDraggedEndpoint,
} from "./sequence-canvas-drag";
import { type ItemDragState, toItemDropPreview, toMovedItemDrag } from "./sequence-canvas-drop";
import {
  type ConnectDragState,
  type EndpointDragState,
  type SequenceCanvasMetrics,
  toSvgPoint,
} from "./sequence-canvas-geometry";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { toSlotLabel } from "./sequence-fragment-labels";
import type {
  SequenceCanvasPointerHandlers,
  SequenceCanvasSelection,
} from "./sequence-message-types";
import { type NoteResizeState, toNoteMovePreview, toNoteResizePreview } from "./sequence-note-drag";

type DragInput = {
  readonly actions: SequenceCanvasActions;
  readonly addAndEdit: (
    kind: SequenceCanvasSelection["kind"],
    add: () => Promise<SequenceDiagram | undefined>,
  ) => Promise<void>;
  readonly diagram: SequenceDiagram;
  readonly messages: readonly SequenceDiagram["messages"][number][];
  readonly metrics: SequenceCanvasMetrics;
  readonly onPressLifeline: (participantId: string) => void;
  readonly participants: readonly SequenceDiagram["participants"][number][];
  readonly select: (next?: SequenceCanvasSelection, additive?: boolean) => void;
  readonly startEditing: (next: SequenceCanvasSelection) => void;
  readonly timelineLayout: SequenceTimelineLayout;
};

type SequenceDrag =
  | (ConnectDragState & { readonly kind: "connect" })
  | (EndpointDragState & { readonly kind: "endpoint" })
  | (ItemDragState & { readonly kind: "item" })
  | (NoteResizeState & { readonly kind: "note-resize" });

export function useSequenceCanvasDrags(input: DragInput) {
  const { metrics } = input;
  const [drag, setDrag] = useState<SequenceDrag>();
  const preview = toDragPreview(drag, input);
  const handlers: SequenceCanvasPointerHandlers = {
    onBeginConnect: (event, fromIndex) => {
      event.preventDefault();
      // 標準の動きを止めると入力欄からフォーカスが外れず、編集の吹き出しで書きかけの文字が消える。先に確定させる。
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      const point = toSvgPoint(event, captureOnSvg(event), metrics);
      setDrag({ fromIndex, kind: "connect", startX: point.x, startY: point.y, ...point });
    },
    onBeginEndpointDrag: (event, messageId, endpoint) => {
      const previewX = toSvgPoint(event, captureOnSvg(event), metrics).x;
      setDrag({ endpoint, kind: "endpoint", messageId, previewX });
    },
    onBeginItemDrag: (event, itemId) => {
      const pointer = toSvgPoint(event, event.currentTarget.ownerSVGElement, metrics);
      setDrag({
        isActive: false,
        itemId,
        keepMembership: event.altKey,
        kind: "item",
        pointer,
        startX: pointer.x,
        startY: pointer.y,
      });
    },
    onBeginNoteResize: (event, noteId, edge) => {
      const { x } = toSvgPoint(event, captureOnSvg(event), metrics);
      setDrag({ edge, kind: "note-resize", noteId, x });
    },
    onSelect: input.select,
    onStartEditing: input.startEditing,
  };

  return {
    connectDrag: drag?.kind === "connect" ? drag : undefined,
    endpointDrag: drag?.kind === "endpoint" ? drag : undefined,
    handlers,
    itemDrag: drag?.kind === "item" ? drag : undefined,
    ...preview,
    svgPointerHandlers: {
      // 指でスクロールを始めると、ブラウザは pointerup を送らずにここで終える。途中の線や案内を残さない。
      onPointerCancel: () => {
        setDrag(undefined);
      },
      onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
        if (drag !== undefined) {
          setDrag(toMovedDrag(drag, event, input));
        }
      },
      onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
        releasePointerCapture(event);

        if (drag !== undefined) {
          setDrag(undefined);
          finishDrag(drag, preview, input);
        }
      },
    },
  };
}

type DragPreview = {
  readonly itemDrop?: ReturnType<typeof toItemDropPreview>;
  readonly noteMove?: ReturnType<typeof toNoteMovePreview>;
};

function toDragPreview(drag: SequenceDrag | undefined, input: DragInput): DragPreview {
  if (drag?.kind === "note-resize") {
    const note = findSequenceNote(input.diagram, drag.noteId);

    return { noteMove: note && toNoteResizePreview({ ...input, note, resize: drag }) };
  }

  if (drag?.kind !== "item" || !drag.isActive) {
    return {};
  }

  const note = findSequenceNote(input.diagram, drag.itemId);

  return {
    itemDrop: toItemDropPreview({
      drag,
      labelOf: (slot) => toSlotLabel(input.diagram, slot),
      metrics: input.metrics,
      timelineLayout: input.timelineLayout,
    }),
    noteMove: note && toNoteMovePreview({ ...input, drag, note }),
  };
}

function toMovedDrag(
  drag: SequenceDrag,
  event: PointerEvent<SVGSVGElement>,
  { diagram, metrics }: DragInput,
): SequenceDrag {
  const point = toSvgPoint(event, event.currentTarget, metrics);

  if (drag.kind === "item") {
    const isNote = findSequenceNote(diagram, drag.itemId) !== undefined;

    return { ...toMovedItemDrag(drag, event, point, isNote), kind: "item" };
  }

  if (drag.kind === "endpoint") {
    return { ...drag, previewX: point.x };
  }

  return drag.kind === "connect" ? { ...drag, ...point } : { ...drag, x: point.x };
}

function finishDrag(drag: SequenceDrag, preview: DragPreview, input: DragInput): void {
  switch (drag.kind) {
    case "connect": {
      finishConnect(drag, input);
      break;
    }
    case "endpoint": {
      updateDraggedEndpoint({
        endpointDrag: drag,
        messages: input.messages,
        metrics: input.metrics,
        onChangeMessage: input.actions.onChangeMessage,
        participants: input.participants,
      });
      break;
    }
    case "item": {
      finishItemDrag(drag.itemId, preview, input.actions);
      break;
    }
    case "note-resize": {
      if (preview.noteMove?.position !== undefined) {
        input.actions.onPlaceNote(drag.noteId, preview.noteMove.position);
      }
      break;
    }
  }
}

/** 縦線から引いて離した所へメッセージを作る。動かさずに離したら、縦線を押したことにする。 */
function finishConnect(connectDrag: ConnectDragState, input: DragInput): void {
  const { actions, addAndEdit, metrics, participants, timelineLayout } = input;
  const connect = toConnectInput({ connectDrag, metrics, participants, timelineLayout });

  if (connect !== undefined) {
    void addAndEdit("message", () => actions.onInsertMessage(connect));
    return;
  }

  const pressed = participants[connectDrag.fromIndex];

  if (pressed !== undefined) {
    input.onPressLifeline(pressed.id);
  }
}

/** 離した場所へ動かす。ノートの置き場所が変わるときは、上下の位置と一緒に1回で変える。 */
function finishItemDrag(
  itemId: string,
  { itemDrop, noteMove }: DragPreview,
  actions: SequenceCanvasActions,
): void {
  if (noteMove?.position !== undefined) {
    actions.onPlaceNote(itemId, noteMove.position, itemDrop?.target);
  } else if (itemDrop !== undefined) {
    actions.onMoveItem(itemId, itemDrop.target);
  }
}
