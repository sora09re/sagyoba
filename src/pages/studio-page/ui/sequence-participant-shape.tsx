import type { ReactNode } from "react";
import type { SequenceParticipantKind } from "../../../entities/flowchart";
import { participantBoxMinHeight } from "./sequence-canvas-geometry";

type ParticipantShapeInput = {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

type ParticipantShapeRenderer = (input: ParticipantShapeInput) => ReactNode;
type ParticipantShapeBox = ParticipantShapeInput & {
  readonly cx: number;
  readonly cy: number;
  /** 絵を描く範囲の上端。名前の行が増えて箱が高くなっても、絵は縦の真ん中に置く。 */
  readonly iconTop: number;
};

const shapeInset = 2;
const iconCenterOffsetX = 26;

const participantShapeRenderers: Record<SequenceParticipantKind, ParticipantShapeRenderer> = {
  actor: renderActorParticipant,
  boundary: renderBoundaryParticipant,
  collections: renderCollectionsParticipant,
  control: renderControlParticipant,
  database: renderDatabaseParticipant,
  entity: renderEntityParticipant,
  participant: renderPlainParticipant,
  queue: renderQueueParticipant,
};

export function SequenceParticipantShape({
  kind,
  ...input
}: ParticipantShapeInput & { readonly kind: SequenceParticipantKind }) {
  return participantShapeRenderers[kind](input);
}

function renderPlainParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);

  return (
    <rect
      className="sequence-participant-shape"
      height={box.height}
      rx="7"
      width={box.width}
      x={box.x}
      y={box.y}
    />
  );
}

function renderActorParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);
  const iconX = box.x + iconCenterOffsetX;

  return (
    <>
      <rect
        className="sequence-participant-shape"
        height={box.height}
        rx="14"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <circle className="sequence-participant-detail" cx={iconX} cy={box.iconTop + 15} r="5.5" />
      <path
        className="sequence-participant-detail"
        d={[
          `M ${iconX} ${box.iconTop + 21} V ${box.iconTop + 35}`,
          `M ${iconX - 12} ${box.iconTop + 27} H ${iconX + 12}`,
          `M ${iconX} ${box.iconTop + 35} L ${iconX - 11} ${box.iconTop + 45}`,
          `M ${iconX} ${box.iconTop + 35} L ${iconX + 11} ${box.iconTop + 45}`,
        ].join(" ")}
      />
    </>
  );
}

function renderBoundaryParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);
  const iconX = box.x + iconCenterOffsetX;

  return (
    <>
      <rect
        className="sequence-participant-shape"
        height={box.height}
        rx="7"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <circle className="sequence-participant-detail" cx={iconX + 7} cy={box.cy} r="13" />
      <path
        className="sequence-participant-detail"
        d={`M ${iconX - 14} ${box.cy} H ${iconX - 6} M ${iconX - 14} ${box.cy - 13} V ${
          box.cy + 13
        }`}
      />
    </>
  );
}

function renderControlParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);
  const iconX = box.x + iconCenterOffsetX;

  return (
    <>
      <rect
        className="sequence-participant-shape"
        height={box.height}
        rx="7"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <circle className="sequence-participant-detail" cx={iconX} cy={box.cy} r="14" />
      <path
        className="sequence-participant-detail"
        d={`M ${iconX - 11} ${box.cy} H ${iconX + 13} l -6 -6 M ${iconX + 13} ${box.cy} l -6 6`}
      />
    </>
  );
}

function renderEntityParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);
  const iconX = box.x + iconCenterOffsetX;

  return (
    <>
      <rect
        className="sequence-participant-shape"
        height={box.height}
        rx="7"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <circle className="sequence-participant-detail" cx={iconX} cy={box.iconTop + 21} r="13" />
      <path
        className="sequence-participant-detail"
        d={`M ${iconX - 14} ${box.iconTop + 39} H ${iconX + 14}`}
      />
    </>
  );
}

function renderDatabaseParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);
  const iconX = box.x + 8;
  const iconY = box.iconTop + 9;

  return (
    <>
      <rect
        className="sequence-participant-shape"
        height={box.height}
        rx="7"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <path
        className="sequence-participant-detail"
        d={`M ${iconX} ${iconY + 7} C ${iconX} ${iconY}, ${iconX + 34} ${iconY}, ${
          iconX + 34
        } ${iconY + 7} V ${iconY + 27} C ${iconX + 34} ${iconY + 34}, ${iconX} ${
          iconY + 34
        }, ${iconX} ${iconY + 27} Z`}
      />
      <path
        className="sequence-participant-detail"
        d={`M ${iconX} ${iconY + 7} C ${iconX} ${iconY + 14}, ${iconX + 34} ${
          iconY + 14
        }, ${iconX + 34} ${iconY + 7}`}
      />
    </>
  );
}

function renderCollectionsParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);
  const iconX = box.x + 8;
  const iconY = box.iconTop + 10;

  return (
    <>
      <rect
        className="sequence-participant-shape"
        height={box.height}
        rx="7"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <rect
        className="sequence-participant-detail sequence-participant-detail-fill"
        height="24"
        rx="4"
        width="30"
        x={iconX + 7}
        y={iconY}
      />
      <rect
        className="sequence-participant-detail sequence-participant-detail-fill"
        height="24"
        rx="4"
        width="30"
        x={iconX}
        y={iconY + 8}
      />
    </>
  );
}

function renderQueueParticipant(input: ParticipantShapeInput): ReactNode {
  const box = toShapeBox(input);
  const iconX = box.x + 6;
  const iconY = box.iconTop + 12;

  return (
    <>
      <rect
        className="sequence-participant-shape"
        height={box.height}
        rx="7"
        width={box.width}
        x={box.x}
        y={box.y}
      />
      <path
        className="sequence-participant-detail"
        d={`M ${iconX + 10} ${iconY} H ${iconX + 34} C ${iconX + 44} ${iconY}, ${
          iconX + 44
        } ${iconY + 30}, ${iconX + 34} ${iconY + 30} H ${iconX + 10} C ${iconX} ${
          iconY + 30
        }, ${iconX} ${iconY}, ${iconX + 10} ${iconY} Z`}
      />
      <path
        className="sequence-participant-detail"
        d={`M ${iconX + 10} ${iconY} C ${iconX + 18} ${iconY}, ${iconX + 18} ${
          iconY + 30
        }, ${iconX + 10} ${iconY + 30}`}
      />
    </>
  );
}

function toShapeBox({
  height: boxHeight,
  width: boxWidth,
  x,
  y,
}: ParticipantShapeInput): ParticipantShapeBox {
  const cy = y + boxHeight / 2;

  return {
    cx: x + boxWidth / 2,
    cy,
    height: boxHeight - shapeInset * 2,
    iconTop: cy - participantBoxMinHeight / 2 + shapeInset,
    width: boxWidth - shapeInset * 2,
    x: x + shapeInset,
    y: y + shapeInset,
  };
}
