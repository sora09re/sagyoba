import { t } from "../../../shared/lib/i18n";
import {
  isSequenceFragmentKind,
  resolveSequenceFragmentKind,
  type SequenceDiagram,
} from "../../../entities/flowchart";
import {
  messageLineY,
  participantCenterX,
  participantTopY,
  participantWidthAt,
  selfMessageLabelInset,
  type SequenceCanvasMetrics,
} from "./sequence-canvas-geometry";
import { toParticipantLabelInsets } from "./sequence-canvas-layout";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { fragmentTabFrameInset } from "./sequence-fragment-geometry";
import type { SequenceCanvasSelection } from "./sequence-message-types";
import { measureSequenceText, type SequenceTextKind } from "./sequence-text-measure";

type Participant = SequenceDiagram["participants"][number];
type Message = SequenceDiagram["messages"][number];

export type PlacementContext = {
  readonly messages: readonly Message[];
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
  readonly timelineLayout: SequenceTimelineLayout;
};

export type EditorPlacement = {
  readonly align: "center" | "start";
  readonly ariaLabel: string;
  /** 行が増えたときに伸ばす向き。図の中の文字が伸びる向きにそろえる。 */
  readonly grow: "both" | "down" | "up";
  readonly kind: SequenceTextKind;
  readonly left: number;
  readonly minWidth: number;
  readonly top: number;
};

export type MessageLabelPosition = {
  readonly isSelf: boolean;
  readonly lineY: number;
  readonly toolbarCenterX: number;
  readonly x: number;
};

/** その場の編集欄を、直す文字の上に重ねる位置。 */
export function toEditorPlacement(
  context: PlacementContext,
  editing: SequenceCanvasSelection,
): EditorPlacement | undefined {
  if (editing.kind === "participant") {
    return toParticipantEditorPlacement(context, editing.id);
  }

  if (editing.kind === "fragment") {
    return toFragmentEditorPlacement(context, editing);
  }

  if (editing.kind === "note") {
    const box = context.metrics.noteBoxById.get(editing.id);

    return box === undefined
      ? undefined
      : {
          align: "start",
          ariaLabel: t("ノートをその場で編集"),
          grow: "down",
          kind: "note",
          left: box.x + 4,
          minWidth: box.width - 8,
          top: box.y + 6,
        };
  }

  const label = toMessageLabelPosition(context, editing.id);

  return label === undefined
    ? undefined
    : {
        align: label.isSelf ? "start" : "center",
        ariaLabel: t("メッセージをその場で編集"),
        grow: "up",
        kind: "message",
        left: label.x,
        minWidth: 120,
        top: label.lineY - 30,
      };
}

/** 枠の条件は見出しの種類の名前（loop など）の右に、区切りの文字は区切りの線の下に重ねる。 */
function toFragmentEditorPlacement(
  context: PlacementContext,
  editing: SequenceCanvasSelection,
): EditorPlacement | undefined {
  const box = context.metrics.fragmentBoxById.get(editing.id);

  if (box === undefined) {
    return undefined;
  }

  if (editing.branchId !== undefined) {
    const branch = box.branches.find((candidate) => candidate.branchId === editing.branchId);

    return branch === undefined
      ? undefined
      : {
          align: "start",
          ariaLabel: t("区切りの文字をその場で編集"),
          grow: "down",
          kind: "message",
          left: box.x + 6,
          minWidth: 140,
          top: branch.y + 6,
        };
  }

  const keyword = isSequenceFragmentKind(box.kind)
    ? resolveSequenceFragmentKind(box.kind).keyword
    : box.kind;

  return {
    align: "start",
    ariaLabel: t("枠の条件をその場で編集"),
    grow: "down",
    kind: "message",
    left: box.x + fragmentTabFrameInset + 6 + measureSequenceText(`${keyword} `, "message"),
    minWidth: 160,
    top: box.y + fragmentTabFrameInset + 2,
  };
}

function toParticipantEditorPlacement(
  context: PlacementContext,
  participantId: string,
): EditorPlacement | undefined {
  const index = context.participants.findIndex((participant) => participant.id === participantId);
  const participant = context.participants[index];

  if (participant === undefined) {
    return undefined;
  }

  const width = participantWidthAt(context.metrics, index);
  const insets = toParticipantLabelInsets(participant);
  const boxLeft = participantCenterX(context.metrics, index) - width / 2;

  return {
    align: "center",
    ariaLabel: t("参加者名をその場で編集"),
    grow: "both",
    kind: "participant",
    left: boxLeft + insets.left + (width - insets.left - insets.right) / 2,
    minWidth: width - insets.left - insets.right,
    top: participantTopY + context.metrics.participantBoxHeight / 2 - 13,
  };
}

/** メッセージの文字と線の位置。自分あてのメッセージは、文字を生命線の右に左寄せで書く。 */
export function toMessageLabelPosition(
  context: PlacementContext,
  messageId: string,
): MessageLabelPosition | undefined {
  const message = context.messages.find((candidate) => candidate.id === messageId);
  const rowIndex = context.timelineLayout.messageRowIndexById.get(messageId);
  const fromIndex = toParticipantIndex(context, message?.fromParticipantId);
  const toIndex = toParticipantIndex(context, message?.toParticipantId);

  if (rowIndex === undefined || fromIndex < 0 || toIndex < 0) {
    return undefined;
  }

  const fromX = participantCenterX(context.metrics, fromIndex);
  const centerX = (fromX + participantCenterX(context.metrics, toIndex)) / 2;
  const isSelf = fromIndex === toIndex;

  return {
    isSelf,
    lineY: messageLineY(context.metrics, rowIndex),
    toolbarCenterX: isSelf ? fromX + 36 : centerX,
    x: isSelf ? fromX + selfMessageLabelInset - 6 : centerX,
  };
}

function toParticipantIndex(context: PlacementContext, participantId: string | undefined): number {
  return context.participants.findIndex((participant) => participant.id === participantId);
}
