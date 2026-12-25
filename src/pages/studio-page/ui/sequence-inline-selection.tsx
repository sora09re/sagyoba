import type { ReactNode } from "react";
import { type SequenceDiagram, toSequenceSiblingPosition } from "../../../entities/flowchart";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import type { ItemDropPreview } from "./sequence-canvas-drop";
import {
  participantCenterX,
  participantTopY,
  selfMessageLoopHeight,
  type SequenceCanvasMetrics,
} from "./sequence-canvas-geometry";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import {
  FragmentBranchRemoveButtons,
  FragmentSelectionToolbar,
  MultiSelectionToolbar,
} from "./sequence-fragment-toolbar";
import { toMessageLabelPosition } from "./sequence-inline-placement";
import type { SequenceCanvasSelection } from "./sequence-message-types";
import {
  MessageSelectionToolbar,
  NoteSelectionToolbar,
  ParticipantSelectionToolbar,
} from "./sequence-selection-toolbar";

type Participant = SequenceDiagram["participants"][number];
type Message = SequenceDiagram["messages"][number];

export type InlineLayerProps = {
  readonly actions: SequenceCanvasActions;
  readonly diagram: SequenceDiagram;
  readonly drop: ItemDropPreview | undefined;
  readonly dropPointer: { readonly x: number; readonly y: number } | undefined;
  readonly editing: SequenceCanvasSelection | undefined;
  /** スマホでは、操作を画面の下の帯に並べ、図の上には出さない。 */
  readonly isPhone: boolean;
  readonly messages: readonly Message[];
  readonly metrics: SequenceCanvasMetrics;
  /** ノートを離すと置かれる場所の言葉。置き場所が変わるときだけ持つ。 */
  readonly notePositionLabel: string | undefined;
  readonly participants: readonly Participant[];
  readonly selectedItems: readonly SequenceCanvasSelection[];
  readonly selection: SequenceCanvasSelection | undefined;
  readonly timelineLayout: SequenceTimelineLayout;
  readonly onAddParticipant: () => void;
  readonly onWrapSelection: () => void;
  readonly onStartEditing: (selection: SequenceCanvasSelection) => void;
  readonly onStopEditing: () => void;
};

/** 選んだものの操作の欄。その場で直している間は出さない（枠の条件を直している間を除く）。 */
export function SelectionToolbars(props: InlineLayerProps): ReactNode {
  return props.selection !== undefined && isToolbarVisible(props.selection, props.editing) ? (
    <SelectionToolbarFor {...props} selection={props.selection} />
  ) : undefined;
}

/**
 * 操作の欄は、その場で直していない間だけ出す。
 * 枠の条件を直している間は、種類も選べるように枠の欄を出したままにする。
 */
function isToolbarVisible(
  selection: SequenceCanvasSelection,
  editing: SequenceCanvasSelection | undefined,
): boolean {
  return (
    editing === undefined ||
    (selection.kind === "fragment" &&
      editing.kind === "fragment" &&
      editing.id === selection.id &&
      editing.branchId === undefined)
  );
}

function SelectionToolbarFor(
  props: InlineLayerProps & { readonly selection: SequenceCanvasSelection },
): ReactNode {
  const { selection } = props;
  const onEdit = () => {
    props.onStartEditing(selection);
  };

  if (props.selectedItems.length > 1) {
    const anchor = toSelectionAnchor(props, selection);

    return anchor === undefined ? undefined : (
      <MultiSelectionToolbar
        count={props.selectedItems.length}
        position={anchor}
        onWrap={props.onWrapSelection}
      />
    );
  }

  if (selection.kind === "fragment") {
    return <FragmentToolbarFor {...props} fragmentId={selection.id} onEdit={onEdit} />;
  }

  if (props.isPhone) {
    return undefined;
  }

  if (selection.kind === "participant") {
    return <ParticipantToolbarFor {...props} participantId={selection.id} onEdit={onEdit} />;
  }

  if (selection.kind === "note") {
    return <NoteToolbarFor {...props} noteId={selection.id} onEdit={onEdit} />;
  }

  return <MessageToolbarFor {...props} messageId={selection.id} onEdit={onEdit} />;
}

function NoteToolbarFor(
  props: InlineLayerProps & { readonly noteId: string; readonly onEdit: () => void },
): ReactNode {
  const box = props.metrics.noteBoxById.get(props.noteId);
  const note = props.diagram.extensions?.find((extension) => extension.id === props.noteId);

  return box === undefined || note === undefined ? undefined : (
    <NoteSelectionToolbar
      actions={props.actions}
      note={note}
      participants={props.participants}
      position={{ centerX: box.x + box.width / 2, top: box.y + box.height + 6 }}
      onEdit={props.onEdit}
    />
  );
}

function FragmentToolbarFor(
  props: InlineLayerProps & { readonly fragmentId: string; readonly onEdit: () => void },
): ReactNode {
  const box = props.metrics.fragmentBoxById.get(props.fragmentId);
  const fragment = props.diagram.extensions?.find((extension) => extension.id === props.fragmentId);

  if (box === undefined || fragment === undefined) {
    return undefined;
  }

  return (
    <>
      {props.isPhone ? undefined : (
        <FragmentSelectionToolbar
          actions={props.actions}
          box={box}
          fragment={fragment}
          onEdit={props.onEdit}
          onStartEditing={props.onStartEditing}
        />
      )}
      {props.editing === undefined ? (
        <FragmentBranchRemoveButtons actions={props.actions} box={box} />
      ) : undefined}
    </>
  );
}

/** 複数を選んだときの欄を出す場所。最後に選んだもののそば。 */
function toSelectionAnchor(
  props: InlineLayerProps,
  selection: SequenceCanvasSelection,
):
  | { readonly align?: "center" | "start"; readonly centerX: number; readonly top: number }
  | undefined {
  if (selection.kind === "fragment") {
    const box = props.metrics.fragmentBoxById.get(selection.id);

    return box === undefined
      ? undefined
      : { align: "start", centerX: box.x + box.width + 8, top: box.y };
  }

  if (selection.kind === "note") {
    const box = props.metrics.noteBoxById.get(selection.id);

    return box === undefined
      ? undefined
      : { centerX: box.x + box.width / 2, top: box.y + box.height + 6 };
  }

  if (selection.kind === "participant") {
    const index = props.participants.findIndex((participant) => participant.id === selection.id);

    return {
      centerX: participantCenterX(props.metrics, index),
      top: participantTopY + props.metrics.participantBoxHeight + 6,
    };
  }

  const label = toMessageLabelPosition(props, selection.id);

  return label === undefined
    ? undefined
    : {
        centerX: label.toolbarCenterX,
        top: label.lineY + (label.isSelf ? selfMessageLoopHeight : 0) + 12,
      };
}

function ParticipantToolbarFor(
  props: InlineLayerProps & { readonly participantId: string; readonly onEdit: () => void },
): ReactNode {
  const index = props.participants.findIndex(
    (participant) => participant.id === props.participantId,
  );
  const participant = props.participants[index];

  return participant === undefined ? undefined : (
    <ParticipantSelectionToolbar
      actions={props.actions}
      canRemove={props.participants.length > 2}
      isFirst={index === 0}
      isLast={index === props.participants.length - 1}
      participant={participant}
      position={{
        centerX: participantCenterX(props.metrics, index),
        top: participantTopY + props.metrics.participantBoxHeight + 6,
      }}
      onEdit={props.onEdit}
    />
  );
}

function MessageToolbarFor(
  props: InlineLayerProps & { readonly messageId: string; readonly onEdit: () => void },
): ReactNode {
  const message = props.messages.find((candidate) => candidate.id === props.messageId);
  const label = toMessageLabelPosition(props, props.messageId);
  const sibling = toSequenceSiblingPosition(props.diagram, props.messageId);

  return message === undefined || label === undefined ? undefined : (
    <MessageSelectionToolbar
      actions={props.actions}
      isFirst={sibling.isFirst}
      isLast={sibling.isLast}
      message={message}
      position={{
        centerX: label.toolbarCenterX,
        top: label.lineY + (label.isSelf ? selfMessageLoopHeight : 0) + 12,
      }}
      onEdit={props.onEdit}
    />
  );
}
