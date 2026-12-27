import { t } from "../../../shared/lib/i18n";
import type { ReactNode } from "react";
import type { SequenceNote } from "../../../entities/sequence-diagram";
import {
  noteLineHeight,
  notePadding,
  type SequenceCanvasMetrics,
  type SequenceNoteBox,
} from "./sequence-canvas-geometry";
import { isAdditiveClick, type SequenceCanvasPointerHandlers } from "./sequence-message-types";

/** ノート。上限の幅を超える文字は折り返し、その分だけ高くする。 */
export function SequenceNoteShape({
  note,
  handlers,
  isSelected,
  metrics,
}: {
  readonly note: SequenceNote;
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly isSelected: boolean;
  readonly metrics: SequenceCanvasMetrics;
}): ReactNode {
  const box = metrics.noteBoxById.get(note.id);

  if (box === undefined) {
    return undefined;
  }

  return (
    <g
      className={`sequence-note sequence-note-${toNotePlacementClass(note)}${isSelected ? " is-selected" : ""}`}
      data-note-id={note.id}
      onClick={(event) => {
        event.stopPropagation();
        handlers.onSelect({ id: note.id, kind: "note" }, isAdditiveClick(event));
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        handlers.onStartEditing({ id: note.id, kind: "note" });
      }}
      onPointerDown={(event) => {
        if (event.button === 0) {
          handlers.onBeginItemDrag(event, note.id);
        }
      }}
    >
      <rect height={box.height} rx={6} width={box.width} x={box.x} y={box.y} />
      <path d={`M ${box.x + box.width - 16} ${box.y} V ${box.y + 16} H ${box.x + box.width}`} />
      <text x={box.x + notePadding} y={box.y + notePadding + 12}>
        {box.lines.map((line, index) => (
          <tspan
            key={`${String(index)}:${line}`}
            dy={index === 0 ? 0 : noteLineHeight}
            x={box.x + notePadding}
          >
            {line}
          </tspan>
        ))}
      </text>
      {isSelected ? (
        <>
          <NoteResizeHandle box={box} edge="left" handlers={handlers} noteId={note.id} />
          <NoteResizeHandle box={box} edge="right" handlers={handlers} noteId={note.id} />
        </>
      ) : undefined}
    </g>
  );
}

/** つまみをつかめる幅。 */
const resizeHandleWidth = 12;

/**
 * 選んだノートの左端・右端のつまみ。横にドラッグすると、ノートを参加者の上に置き、
 * 端を合わせた生命線までまたがらせる。
 */
function NoteResizeHandle({
  box,
  edge,
  handlers,
  noteId,
}: {
  readonly box: SequenceNoteBox;
  readonly edge: "left" | "right";
  readonly handlers: SequenceCanvasPointerHandlers;
  readonly noteId: string;
}): ReactNode {
  const x = edge === "left" ? box.x : box.x + box.width;
  const gripHeight = Math.min(24, box.height - 8);

  return (
    <g
      aria-label={
        edge === "left"
          ? t("ノートの左端（ドラッグでまたがる参加者を変える）")
          : t("ノートの右端（ドラッグでまたがる参加者を変える）")
      }
      className="sequence-note-resize-handle"
      data-edge={edge}
      onClick={(event) => {
        event.stopPropagation();
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }

        event.preventDefault();
        // ノート全体のドラッグ（置き場所の変更）を始めない。
        event.stopPropagation();
        handlers.onBeginNoteResize(event, noteId, edge);
      }}
    >
      <rect
        className="sequence-note-resize-hit"
        height={box.height}
        width={resizeHandleWidth}
        x={x - resizeHandleWidth / 2}
        y={box.y}
      />
      <rect
        className="sequence-note-resize-grip"
        height={gripHeight}
        rx={3}
        width={6}
        x={x - 3}
        y={box.y + box.height / 2 - gripHeight / 2}
      />
    </g>
  );
}

function toNotePlacementClass(note: SequenceNote): "left" | "over" | "right" {
  if (note.notePlacement === "left-of") {
    return "left";
  }

  if (note.notePlacement === "right-of") {
    return "right";
  }

  return "over";
}
