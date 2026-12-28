import { findSequenceFragment, isSequenceFragment } from "../model/sequence-extension";
import type {
  SequenceDiagram,
  SequenceFragment,
  SequenceFragmentKind,
  SequenceParticipantKind,
} from "../model/sequence-diagram-types";
import type { SequenceDropTarget } from "../model/sequence-fragment-editing";
import type { SequenceNotePosition } from "../model/sequence-note-placement";
import { toSequenceFragmentBranches } from "../model/sequence-fragment-tree";
import type { MessageChangeInput, SequenceCanvasSelection } from "./sequence-message-types";

type SavedDiagram = Promise<SequenceDiagram | undefined>;

/** シーケンス図キャンバスから図を変える操作。追加の操作は、保存した図を返す。 */
export type SequenceCanvasActions = {
  readonly onAddFragmentBranch: (fragmentId: string) => SavedDiagram;
  /** afterItemId があれば、そのすぐ下に足す。 */
  readonly onAddMessage: (afterItemId?: string) => SavedDiagram;
  readonly onAddNote: () => SavedDiagram;
  readonly onAddParticipant: () => SavedDiagram;
  readonly onChangeFragmentBranchLabel: (
    fragmentId: string,
    branchId: string,
    label: string,
  ) => void;
  readonly onChangeFragmentKind: (fragmentId: string, kind: SequenceFragmentKind) => void;
  readonly onChangeFragmentLabel: (fragmentId: string, label: string) => void;
  readonly onChangeMessage: (messageId: string, input: MessageChangeInput) => void;
  readonly onChangeNoteLabel: (noteId: string, label: string) => void;
  readonly onChangeParticipantKind: (participantId: string, kind: SequenceParticipantKind) => void;
  readonly onChangeParticipantLabel: (participantId: string, label: string) => void;
  readonly onInsertMessage: (
    input: SequenceDropTarget & {
      readonly fromParticipantId: string;
      readonly toParticipantId: string;
    },
  ) => SavedDiagram;
  /** メッセージ・ノート・枠を、指定した枠の区切りの中へ動かす。 */
  readonly onMoveItem: (itemId: string, target: SequenceDropTarget) => void;
  readonly onMoveMessage: (messageId: string, direction: "down" | "up") => void;
  /** ノートの置き場所（対象の参加者と左・上・右）を変える。target があれば上下にも動かす。 */
  readonly onPlaceNote: (
    noteId: string,
    position: SequenceNotePosition,
    target?: SequenceDropTarget,
  ) => void;
  readonly onMoveParticipant: (participantId: string, direction: "left" | "right") => void;
  readonly onRemoveFragment: (fragmentId: string) => void;
  readonly onRemoveFragmentBranch: (fragmentId: string, branchId: string) => void;
  readonly onRemoveMessage: (messageId: string) => void;
  readonly onRemoveNote: (noteId: string) => void;
  readonly onRemoveParticipant: (participantId: string) => void;
  /** メッセージに番号を付けるか。 */
  readonly onShowNumbers: (showsNumbers: boolean) => void;
  /** 枠だけを外し、中身は残す。 */
  readonly onUnwrapFragment: (fragmentId: string) => void;
  /** 選んだものを枠で囲む。 */
  readonly onWrapInFragment: (itemIds: readonly string[]) => SavedDiagram;
};

/** 選んだものの種類ごとに、図にある ID を並べる。 */
export function toSelectableIds(
  diagram: SequenceDiagram,
  kind: SequenceCanvasSelection["kind"],
): readonly string[] {
  if (kind === "participant") {
    return diagram.participants.map((participant) => participant.id);
  }

  if (kind === "message") {
    return diagram.messages.map((message) => message.id);
  }

  return (diagram.extensions ?? [])
    .filter((extension) =>
      kind === "fragment" ? isSequenceFragment(extension) : extension.kind === "note",
    )
    .map((extension) => extension.id);
}

/** 選んだものの文字を、その場の編集で書き換える。 */
export function commitSelectionLabel(
  diagram: SequenceDiagram,
  selection: SequenceCanvasSelection,
  label: string,
  actions: SequenceCanvasActions,
): void {
  if (selection.kind === "participant") {
    actions.onChangeParticipantLabel(selection.id, label);
    return;
  }

  if (selection.kind === "note") {
    actions.onChangeNoteLabel(selection.id, label);
    return;
  }

  if (selection.kind === "fragment") {
    if (selection.branchId === undefined) {
      actions.onChangeFragmentLabel(selection.id, label);
    } else {
      actions.onChangeFragmentBranchLabel(selection.id, selection.branchId, label);
    }

    return;
  }

  const message = diagram.messages.find((candidate) => candidate.id === selection.id);

  if (message !== undefined) {
    actions.onChangeMessage(message.id, { ...message, label });
  }
}

export function removeSelection(
  selection: SequenceCanvasSelection,
  actions: SequenceCanvasActions,
): void {
  if (selection.kind === "participant") {
    actions.onRemoveParticipant(selection.id);
  } else if (selection.kind === "message") {
    actions.onRemoveMessage(selection.id);
  } else if (selection.kind === "fragment") {
    // 元に戻せないので、Delete キーでは枠だけを外し、中身は残す。
    actions.onUnwrapFragment(selection.id);
  } else {
    actions.onRemoveNote(selection.id);
  }
}

export function readSelectionLabel(
  diagram: SequenceDiagram,
  selection: SequenceCanvasSelection,
): string | undefined {
  if (selection.kind === "fragment" && selection.branchId !== undefined) {
    const fragment = findSequenceFragment(diagram, selection.id);

    return fragment === undefined
      ? undefined
      : toSequenceFragmentBranches(fragment).find((branch) => branch.id === selection.branchId)
          ?.label;
  }

  return toLabeledItems(diagram, selection.kind).find((item) => item.id === selection.id)?.label;
}

function toLabeledItems(
  diagram: SequenceDiagram,
  kind: SequenceCanvasSelection["kind"],
): readonly { readonly id: string; readonly label: string }[] {
  if (kind === "participant") {
    return diagram.participants;
  }

  return kind === "message" ? diagram.messages : (diagram.extensions ?? []);
}

/** else などの区切りを足し、足した区切りの文字をすぐ直せるようにする。 */
export async function addBranchAndEdit(
  fragment: SequenceFragment,
  actions: SequenceCanvasActions,
  onStartEditing: (selection: SequenceCanvasSelection) => void,
): Promise<void> {
  const before = new Set(toSequenceFragmentBranches(fragment).map((branch) => branch.id));
  const diagram = await actions.onAddFragmentBranch(fragment.id);
  const added =
    diagram &&
    findSequenceFragment(diagram, fragment.id)?.branches?.find((branch) => !before.has(branch.id));

  if (added !== undefined) {
    onStartEditing({ branchId: added.id, id: fragment.id, kind: "fragment" });
  }
}
