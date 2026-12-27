import {
  type SequenceArrowType,
  type SequenceDiagram,
  type SequenceDropTarget,
  type SequenceFragmentKind,
  type SequenceExtensionInput,
  type SequenceExtensionKind,
  type SequenceNotePosition,
  type SequenceParticipantKind,
  addSequenceExtension,
  addSequenceFragmentBranch,
  changeSequenceFragmentKind,
  moveSequenceItem,
  removeSequenceFragment,
  removeSequenceFragmentBranch,
  renameSequenceExtension,
  renameSequenceFragmentBranch,
  unwrapSequenceFragment,
  wrapSequenceItemsInFragment,
  addSequenceMessage,
  addSequenceParticipant,
  changeSequenceNumbersVisibility,
  changeSequenceParticipantKind,
  insertSequenceMessage,
  moveSequenceMessage,
  moveSequenceParticipant,
  placeSequenceNote,
  removeSequenceExtension,
  removeSequenceMessage,
  removeSequenceParticipant,
  renameSequenceParticipant,
  updateSequenceExtension,
  updateSequenceMessage,
} from "../../../../entities/sequence-diagram";

/** シーケンス図の編集。update は、履歴に残して保存する。 */
export function createSequenceDiagramEditor(updateSelectedDiagram: UpdateSelectedDiagram) {
  return {
    ...toSequenceFragmentEditor(updateSelectedDiagram),
    /** participantId がなければ、左端の参加者に付ける。 */
    addSequenceExtension: (kind: SequenceExtensionKind, participantId?: string) =>
      updateSelectedDiagram((diagram) => addSequenceExtension(diagram, { kind, participantId })),
    addSequenceMessage: (afterItemId?: string) =>
      updateSelectedDiagram((diagram) => addSequenceMessage(diagram, { afterItemId })),
    addSequenceParticipant: () =>
      updateSelectedDiagram((diagram) => addSequenceParticipant(diagram)),
    changeSequenceParticipantKind: (participantId: string, kind: SequenceParticipantKind) =>
      updateSelectedDiagram((diagram) =>
        changeSequenceParticipantKind(diagram, { kind, participantId }),
      ),
    insertSequenceMessage: (input: Parameters<typeof insertSequenceMessage>[1]) =>
      updateSelectedDiagram((diagram) => insertSequenceMessage(diagram, input)),
    moveSequenceMessage: (messageId: string, direction: "down" | "up") =>
      updateSelectedDiagram((diagram) => moveSequenceMessage(diagram, { direction, messageId })),
    moveSequenceParticipant: (participantId: string, direction: "left" | "right") =>
      updateSelectedDiagram((diagram) =>
        moveSequenceParticipant(diagram, { direction, participantId }),
      ),
    removeSequenceExtension: (extensionId: string) =>
      updateSelectedDiagram((diagram) => removeSequenceExtension(diagram, { extensionId })),
    removeSequenceMessage: (messageId: string) =>
      updateSelectedDiagram((diagram) => removeSequenceMessage(diagram, { messageId })),
    removeSequenceParticipant: (participantId: string) =>
      updateSelectedDiagram((diagram) => removeSequenceParticipant(diagram, { participantId })),
    updateSequenceExtension: (extensionId: string, input: SequenceExtensionInput) =>
      updateSelectedDiagram((diagram) =>
        updateSequenceExtension(diagram, {
          extensionId,
          ...input,
        }),
      ),
    updateSequenceMessage: (
      messageId: string,
      input: {
        readonly fromParticipantId: string;
        readonly label: string;
        readonly toParticipantId: string;
        readonly type: SequenceArrowType;
      },
    ) =>
      updateSelectedDiagram((diagram) =>
        updateSequenceMessage(diagram, {
          messageId,
          ...input,
        }),
      ),
    updateSequenceParticipantLabel: (participantId: string, label: string) =>
      updateSelectedDiagram((diagram) =>
        renameSequenceParticipant(diagram, { label, participantId }),
      ),
    updateSequenceNumbersVisibility: (showSequenceNumbers: boolean) =>
      updateSelectedDiagram((diagram) =>
        changeSequenceNumbersVisibility(diagram, { showSequenceNumbers }),
      ),
  };
}

type UpdateSelectedDiagram = (
  updateDiagram: (diagram: SequenceDiagram) => SequenceDiagram,
) => Promise<SequenceDiagram | undefined>;

/** 枠（Loop・Alt など）とノートの置き場所を、キャンバスで直す操作。 */
function toSequenceFragmentEditor(update: UpdateSelectedDiagram) {
  return {
    addSequenceFragmentBranch: (fragmentId: string) =>
      update((diagram) => addSequenceFragmentBranch(diagram, { fragmentId })),
    changeSequenceFragmentKind: (fragmentId: string, kind: SequenceFragmentKind) =>
      update((diagram) => changeSequenceFragmentKind(diagram, { fragmentId, kind })),
    moveSequenceItem: (itemId: string, target: SequenceDropTarget) =>
      update((diagram) => moveSequenceItem(diagram, { itemId, target })),
    placeSequenceNote: (
      noteId: string,
      position: SequenceNotePosition,
      target?: SequenceDropTarget,
    ) => update((diagram) => placeSequenceNote(diagram, { noteId, ...position, target })),
    removeSequenceFragment: (fragmentId: string) =>
      update((diagram) => removeSequenceFragment(diagram, { fragmentId })),
    removeSequenceFragmentBranch: (fragmentId: string, branchId: string) =>
      update((diagram) => removeSequenceFragmentBranch(diagram, { branchId, fragmentId })),
    renameSequenceExtension: (extensionId: string, label: string) =>
      update((diagram) => renameSequenceExtension(diagram, { extensionId, label })),
    renameSequenceFragmentBranch: (fragmentId: string, branchId: string, label: string) =>
      update((diagram) => renameSequenceFragmentBranch(diagram, { branchId, fragmentId, label })),
    unwrapSequenceFragment: (fragmentId: string) =>
      update((diagram) => unwrapSequenceFragment(diagram, { fragmentId })),
    wrapSequenceItemsInFragment: (itemIds: readonly string[], kind: SequenceFragmentKind) =>
      update((diagram) => wrapSequenceItemsInFragment(diagram, { itemIds, kind })),
  };
}
