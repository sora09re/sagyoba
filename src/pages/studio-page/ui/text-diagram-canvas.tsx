import { t } from "../../../shared/lib/i18n";
import type { TextDiagram } from "../../../entities/studio-file";
import {
  toClassSelection,
  toErSelection,
  toStateSelection,
  type ElementSelection,
} from "../model/studio-tools/element-selection";
import type { StudioFilesState } from "../model/studio-tools/use-studio-pane";
import { ClassDiagramCanvas } from "../../../entities/class-diagram";
import { ErDiagramCanvas } from "../../../entities/er-diagram";
import { StateDiagramCanvas } from "../../../entities/state-diagram";

type TextDiagramCanvasProps = {
  readonly diagram: TextDiagram;
  readonly filesState: StudioFilesState;
  readonly onClearSelection: () => void;
  readonly onSelect: (selection: ElementSelection) => void;
  readonly selection: ElementSelection | undefined;
};

export function TextDiagramCanvas(props: TextDiagramCanvasProps) {
  return (
    <section className="text-diagram-canvas" aria-label={t("Mermaid ソース編集")}>
      <TextDiagramCanvasByType {...props} />
    </section>
  );
}

function TextDiagramCanvasByType({
  diagram,
  filesState,
  selection,
  ...common
}: TextDiagramCanvasProps) {
  if (diagram.type === "class") {
    return (
      <ClassDiagramCanvas
        {...common}
        diagram={diagram}
        selection={toClassSelection(selection)}
        onEdit={filesState.applyClassDiagramEdit}
      />
    );
  }
  if (diagram.type === "state") {
    return (
      <StateDiagramCanvas
        {...common}
        diagram={diagram}
        selection={toStateSelection(selection)}
        onEdit={filesState.applyStateDiagramEdit}
      />
    );
  }
  return (
    <ErDiagramCanvas
      {...common}
      diagram={diagram}
      selection={toErSelection(selection)}
      onEdit={filesState.applyErDiagramEdit}
    />
  );
}
