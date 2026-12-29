import { isWrittenDocument } from "../../../entities/flowchart";
import type { useStudioFiles } from "../model/session/use-studio-files";
import type { PaneSelection } from "../model/studio-tools/use-pane-selection";
import {
  FlowchartDiagramCanvas,
  type FlowchartDiagramCanvasProps,
} from "./flowchart-diagram-canvas";
import { SequenceCanvas } from "./sequence-canvas/sequence-canvas";
import { toSequenceCanvasActions } from "./sequence-canvas/sequence-canvas-diagram-actions";
import { WrittenDocumentView } from "./written-document-view";
import { TextDiagramCanvas } from "./text-diagram-canvas";

type DiagramCanvasByTypeProps = {
  readonly filesState: ReturnType<typeof useStudioFiles>;
  readonly selected: PaneSelection;
  readonly selection: FlowchartDiagramCanvasProps["selection"];
};

/** 開いているものの種類に合った編集画面。 */
export function DiagramCanvasByType({ filesState, selected, selection }: DiagramCanvasByTypeProps) {
  if (
    filesState.selectedStudioFile !== undefined &&
    isWrittenDocument(filesState.selectedStudioFile)
  ) {
    const { answerStore, fileName } = filesState.fileSync;
    return (
      <WrittenDocumentView
        key={filesState.selectedStudioFile.id}
        answers={{ fileName, store: answerStore }}
        document={filesState.selectedStudioFile}
        onEditKanban={filesState.applyKanbanEdit}
        onEditTable={filesState.applyTableEdit}
        onChangeText={filesState.applyMarkdownText}
        onOpenFile={filesState.openFile}
      />
    );
  }

  if (filesState.selectedStudioFile?.type === "sequence") {
    return (
      <SequenceCanvas
        actions={toSequenceCanvasActions(filesState)}
        diagram={filesState.selectedStudioFile}
        selection={selected.sequenceSelection}
        onSelect={selected.selectInSequence}
      />
    );
  }

  if (
    filesState.selectedStudioFile !== undefined &&
    filesState.selectedStudioFile.type !== "flowchart"
  ) {
    return (
      <TextDiagramCanvas
        key={filesState.selectedStudioFile.id}
        diagram={filesState.selectedStudioFile}
        filesState={filesState}
        selection={selected.elementSelection}
        onClearSelection={selected.clearElementSelection}
        onSelect={selected.selectElement}
      />
    );
  }

  return (
    <FlowchartDiagramCanvas filesState={filesState} selected={selected} selection={selection} />
  );
}
