import { t } from "../../../../shared/lib/i18n";
import { Stack } from "@mantine/core";
import type { ClassDiagramModel, TextDiagram } from "../../../../entities/flowchart";
import type { ClassDiagramSelection } from "../../model/studio-tools/element-selection";
import type { ClassCanvasEditor } from "./class-canvas-types";
import { toClassDiagramActions, type ClassDiagramCanvasActions } from "./class-diagram-actions";
import { ClassNamespaceInspector } from "./class-namespace-inspector";
import { ClassNoteInspector } from "./class-note-inspector";
import { ClassRelationEditor } from "./class-relation-editor";
import { SelectedClassInspector } from "./selected-class-inspector";
import { ElementHeading } from "../common/element-heading";

export type ClassDiagramInspectorProps = {
  readonly diagram: TextDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: ClassCanvasEditor;
  readonly selection: ClassDiagramSelection | undefined;
};

const noInspector = undefined;
const emptyModel: ClassDiagramModel = { classes: [], relations: [] };

/** 選んだクラスか関係か付箋か枠の欄。 */
export function ClassDiagramInspector({
  diagram,
  selection,
  onClearSelection,
  onEdit,
}: ClassDiagramInspectorProps) {
  if (selection === undefined) return noInspector;
  const model = diagram.classModel ?? emptyModel;
  const common = { actions: toClassDiagramActions(onEdit), onClearSelection };
  const { id } = selection;

  if (selection.type === "namespace") {
    return <ClassNamespaceInspector {...common} model={model} namespaceId={id} />;
  }
  if (selection.type === "note") {
    return <ClassNoteInspector {...common} model={model} noteId={id} />;
  }
  if (selection.type === "class") {
    return <SelectedClassInspector {...common} classId={id} model={model} />;
  }
  const relation = model.relations.find((item) => item.id === id);
  return (
    relation && (
      <SelectedRelationInspector
        {...common}
        classes={model.classes}
        diagramId={diagram.id}
        relation={relation}
      />
    )
  );
}

function SelectedRelationInspector({
  actions,
  classes,
  diagramId,
  relation,
  onClearSelection,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classes: readonly NonNullable<TextDiagram["classModel"]>["classes"][number][];
  readonly diagramId: string;
  readonly onClearSelection: () => void;
  readonly relation: NonNullable<TextDiagram["classModel"]>["relations"][number];
}) {
  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("関係")}
        onRemove={() => {
          onClearSelection();
          actions.onRemoveRelation(relation.id);
        }}
      />
      <ClassRelationEditor
        classOptions={classes.map((classItem) => ({
          label: classItem.name,
          value: classItem.id,
        }))}
        diagramId={diagramId}
        relation={relation}
        onChangeRelation={actions.onChangeRelation}
      />
    </Stack>
  );
}
