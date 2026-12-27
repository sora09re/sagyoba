import type { RefObject } from "react";
import type { SequenceDiagram } from "../../../entities/sequence-diagram";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import { SequenceCanvasToolbar } from "./sequence-canvas-toolbar";
import { SequencePhoneConnectBar, SequencePhoneToolbar } from "./sequence-phone-controls";
import { SequencePhoneSelectionBar } from "./sequence-phone-selection-bar";
import type { useSequenceCanvasInteraction } from "./use-sequence-canvas-interaction";

/** 図に重ねる操作の欄。スマホでは、選んでいるものに合わせて切り替わる下の帯にする。 */
export function SequenceCanvasControls({
  actions,
  diagram,
  interaction,
  isPhone,
  scrollContentRef,
  onAddParticipant,
}: {
  readonly actions: SequenceCanvasActions;
  readonly diagram: SequenceDiagram;
  readonly interaction: ReturnType<typeof useSequenceCanvasInteraction>;
  readonly isPhone: boolean;
  readonly scrollContentRef: RefObject<HTMLDivElement | null>;
  readonly onAddParticipant: () => void;
}) {
  const { addAndEdit, connection, selection, wrapSelection } = interaction;

  if (isPhone && connection.isConnecting) {
    return <SequencePhoneConnectBar onCancel={connection.cancel} />;
  }

  if (isPhone && selection !== undefined) {
    return (
      <SequencePhoneSelectionBar
        actions={actions}
        diagram={diagram}
        selection={selection}
        onAddMessage={interaction.addMessage}
        onConnect={connection.start}
        onStartEditing={interaction.startEditing}
        onWrap={wrapSelection}
      />
    );
  }

  const Toolbar = isPhone ? SequencePhoneToolbar : SequenceCanvasToolbar;

  return (
    <Toolbar
      canWrap={interaction.canWrapSelection}
      image={{
        layerRef: scrollContentRef,
        onBeforeCapture: interaction.select,
        title: diagram.title,
      }}
      onAddMessage={interaction.addMessage}
      onAddNote={() => void addAndEdit("note", actions.onAddNote)}
      onAddParticipant={onAddParticipant}
      onToggleNumbers={() => {
        actions.onShowNumbers(diagram.showSequenceNumbers !== true);
      }}
      showsNumbers={diagram.showSequenceNumbers === true}
      onWrap={wrapSelection}
    />
  );
}
