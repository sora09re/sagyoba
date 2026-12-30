import { StateDiagramInspector } from "./state-diagram-canvas/state-diagram-inspector";
import type { StudioFile, TextDiagram } from "../../../entities/flowchart";
import type { StudioFilesState, StudioPane } from "../model/studio-tools/use-studio-pane";
import {
  toClassSelection,
  toErSelection,
  toMindmapSelection,
  toStateSelection,
  type ElementSelection,
} from "../model/studio-tools/element-selection";
import { toSequenceSelectionItems } from "../model/studio-tools/sequence-selection";
import { ErDiagramInspector } from "./er-diagram-canvas/er-diagram-inspector";
import { FlowchartElementFields } from "./flowchart-element-fields";
import { MindmapInspector } from "./mindmap-canvas/mindmap-inspector";
import { SequenceInspector } from "./sequence-inspector";
import type { SequenceInspectorProps } from "./sequence-inspector-types";
import { ClassDiagramInspector } from "./class-diagram-canvas/class-diagram-inspector";

type ElementEditorFieldsProps = {
  readonly diagram: StudioFile;
  readonly pane: StudioPane;
};

/** 選んでいる要素の編集の欄。図の種類に合ったものを出す。 */
export function ElementEditorFields({
  diagram,
  pane: { filesState, selected, selection },
}: ElementEditorFieldsProps) {
  if (diagram.type === "flowchart") {
    return (
      <FlowchartElementFields
        diagram={diagram}
        filesState={filesState}
        selectedGroupId={selected.selectedGroupId}
        selection={selection}
      />
    );
  }

  if (diagram.type === "sequence") {
    const item = toSequenceSelectionItems(selected.sequenceSelection, diagram.id).at(0);
    return (
      item !== undefined && (
        <SequenceInspector
          {...toSequenceInspectorActions(filesState)}
          diagram={diagram}
          selection={item}
          onClearSelection={() => {
            selected.selectInSequence({ diagramId: diagram.id, items: [] });
          }}
        />
      )
    );
  }

  return (
    isTextDiagram(diagram) && (
      <TextDiagramInspector
        diagram={diagram}
        filesState={filesState}
        selection={selected.elementSelection}
        onClearSelection={selected.clearElementSelection}
      />
    )
  );
}

function toSequenceInspectorActions(
  filesState: StudioFilesState,
): Omit<SequenceInspectorProps, "diagram" | "onClearSelection" | "selection"> {
  return {
    onAddActivation: (participantId) =>
      void filesState.addSequenceExtension("activation", participantId),
    onChangeMessage: (messageId, input) => void filesState.updateSequenceMessage(messageId, input),
    onChangeParticipantKind: (participantId, kind) =>
      void filesState.changeSequenceParticipantKind(participantId, kind),
    onChangeParticipantLabel: (participantId, label) =>
      void filesState.updateSequenceParticipantLabel(participantId, label),
    onChangeSequenceExtension: (extensionId, input) =>
      void filesState.updateSequenceExtension(extensionId, input),
    onRemoveMessage: (messageId) => void filesState.removeSequenceMessage(messageId),
    onRemoveParticipant: (participantId) =>
      void filesState.removeSequenceParticipant(participantId),
    onRemoveSequenceExtension: (extensionId) =>
      void filesState.removeSequenceExtension(extensionId),
  };
}

function isTextDiagram(diagram: StudioFile): diagram is TextDiagram {
  return (
    diagram.type === "class" ||
    diagram.type === "er" ||
    diagram.type === "mindmap" ||
    diagram.type === "state"
  );
}

/** クラス図・ER 図・状態遷移図・マインドマップの欄。編集はどれも、その種類の図への編集で行う。 */
function TextDiagramInspector({
  diagram,
  filesState,
  selection,
  ...common
}: {
  readonly diagram: TextDiagram;
  readonly filesState: StudioFilesState;
  readonly onClearSelection: () => void;
  readonly selection: ElementSelection | undefined;
}) {
  if (diagram.type === "class") {
    return (
      <ClassDiagramInspector
        {...common}
        diagram={diagram}
        selection={toClassSelection(selection)}
        onEdit={filesState.applyClassDiagramEdit}
      />
    );
  }
  if (diagram.type === "state") {
    return (
      <StateDiagramInspector
        {...common}
        diagram={diagram}
        selection={toStateSelection(selection)}
        onEdit={filesState.applyStateDiagramEdit}
      />
    );
  }
  if (diagram.type === "mindmap") {
    return (
      <MindmapInspector
        {...common}
        diagram={diagram}
        selection={toMindmapSelection(selection)}
        onEdit={filesState.applyMindmapEdit}
      />
    );
  }
  return (
    <ErDiagramInspector
      {...common}
      diagram={diagram}
      selection={toErSelection(selection)}
      onEdit={filesState.applyErDiagramEdit}
    />
  );
}
