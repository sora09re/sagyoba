import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import type { useStudioFiles } from "../model/flowchart-editor/use-studio-files";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";

type StudioFilesState = ReturnType<typeof useStudioFiles>;

/** 図の編集の操作を、シーケンス図キャンバスの操作につなぐ。 */
export function toSequenceCanvasActions(filesState: StudioFilesState): SequenceCanvasActions {
  const findNote = (noteId: string) =>
    toSelectedSequenceDiagram(filesState)?.extensions?.find((extension) => extension.id === noteId);

  return {
    ...toFragmentActions(filesState),
    onAddMessage: filesState.addSequenceMessage,
    onAddNote: () => filesState.addSequenceExtension("note"),
    onAddParticipant: filesState.addSequenceParticipant,
    onChangeMessage: (messageId, input) => void filesState.updateSequenceMessage(messageId, input),
    onChangeNoteLabel: (noteId, label) => {
      const note = findNote(noteId);

      if (note !== undefined) {
        void filesState.renameSequenceExtension(noteId, label);
      }
    },
    onChangeParticipantKind: (participantId, kind) =>
      void filesState.changeSequenceParticipantKind(participantId, kind),
    onChangeParticipantLabel: (participantId, label) =>
      void filesState.updateSequenceParticipantLabel(participantId, label),
    onInsertMessage: filesState.insertSequenceMessage,
    onMoveMessage: (messageId, direction) =>
      void filesState.moveSequenceMessage(messageId, direction),
    onMoveParticipant: (participantId, direction) =>
      void filesState.moveSequenceParticipant(participantId, direction),
    onPlaceNote: (noteId, position, target) =>
      void filesState.placeSequenceNote(noteId, position, target),
    onRemoveMessage: (messageId) => void filesState.removeSequenceMessage(messageId),
    onRemoveNote: (noteId) => void filesState.removeSequenceExtension(noteId),
    onRemoveParticipant: (participantId) =>
      void filesState.removeSequenceParticipant(participantId),
    onShowNumbers: (showsNumbers) => void filesState.updateSequenceNumbersVisibility(showsNumbers),
  };
}

function toSelectedSequenceDiagram(filesState: StudioFilesState): SequenceDiagram | undefined {
  return filesState.selectedStudioFile?.type === "sequence"
    ? filesState.selectedStudioFile
    : undefined;
}

function toFragmentActions(
  filesState: StudioFilesState,
): Pick<
  SequenceCanvasActions,
  | "onAddFragmentBranch"
  | "onChangeFragmentBranchLabel"
  | "onChangeFragmentKind"
  | "onChangeFragmentLabel"
  | "onMoveItem"
  | "onRemoveFragment"
  | "onRemoveFragmentBranch"
  | "onUnwrapFragment"
  | "onWrapInFragment"
> {
  return {
    onAddFragmentBranch: filesState.addSequenceFragmentBranch,
    onChangeFragmentBranchLabel: (fragmentId, branchId, label) =>
      void filesState.renameSequenceFragmentBranch(fragmentId, branchId, label),
    onChangeFragmentKind: (fragmentId, kind) =>
      void filesState.changeSequenceFragmentKind(fragmentId, kind),
    onChangeFragmentLabel: (fragmentId, label) =>
      void filesState.renameSequenceExtension(fragmentId, label),
    onMoveItem: (itemId, target) => void filesState.moveSequenceItem(itemId, target),
    onRemoveFragment: (fragmentId) => void filesState.removeSequenceFragment(fragmentId),
    onRemoveFragmentBranch: (fragmentId, branchId) =>
      void filesState.removeSequenceFragmentBranch(fragmentId, branchId),
    onUnwrapFragment: (fragmentId) => void filesState.unwrapSequenceFragment(fragmentId),
    onWrapInFragment: (itemIds) => filesState.wrapSequenceItemsInFragment(itemIds, "loop"),
  };
}
