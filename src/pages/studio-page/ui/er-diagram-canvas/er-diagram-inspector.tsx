import { t } from "../../../../shared/lib/i18n";
import { Stack } from "@mantine/core";
import type { ErDiagram } from "../../../../entities/flowchart";
import type { ErDiagramSelection } from "../../model/studio-tools/element-selection";
import { CommitTextInput } from "../../../../shared/ui/inputs";
import { ElementHeading } from "../../../../shared/ui/canvas";
import type { ErCanvasEditor } from "./er-canvas-types";
import { toErDiagramActions } from "./er-diagram-actions";
import { ErRelationshipEditor } from "./er-relationship-editor";

type ErDiagramInspectorProps = {
  readonly diagram: ErDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: ErCanvasEditor;
  readonly selection: ErDiagramSelection | undefined;
};

/** 選んだエンティティか関係の欄。*/
export function ErDiagramInspector(props: ErDiagramInspectorProps) {
  return (
    <Stack className="inspector-section" gap="sm">
      <ErDiagramInspectorFields {...props} />
    </Stack>
  );
}

function ErDiagramInspectorFields({
  diagram,
  onClearSelection,
  onEdit,
  selection,
}: ErDiagramInspectorProps) {
  const actions = toErDiagramActions(onEdit);
  const { entities, relationships } = diagram.erModel;
  const entity = entities.find(({ id }) => selection?.type === "entity" && id === selection.id);
  const relationship = relationships.find(
    ({ id }) => selection?.type === "relationship" && id === selection.id,
  );

  if (entity !== undefined) {
    return (
      <>
        <ElementHeading
          title={t("エンティティ")}
          onRemove={() => {
            onClearSelection();
            actions.onRemoveEntity(entity.id);
          }}
        />
        <CommitTextInput
          label={t("エンティティ名")}
          syncKey={`${entity.id}-name`}
          value={entity.name}
          onCommit={(name) => {
            if (name.trim() !== "") actions.onRenameEntity(entity.id, name.trim());
          }}
        />
      </>
    );
  }

  return (
    relationship !== undefined && (
      <>
        <ElementHeading
          title={t("関係")}
          onRemove={() => {
            onClearSelection();
            actions.onRemoveRelationship(relationship.id);
          }}
        />
        <ErRelationshipEditor
          diagramId={diagram.id}
          entityOptions={entities.map(({ id, name }) => ({ label: name, value: id }))}
          relationship={relationship}
          onChangeRelationship={actions.onChangeRelationship}
        />
      </>
    )
  );
}
