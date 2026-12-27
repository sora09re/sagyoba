import { t } from "../../../../shared/lib/i18n";
import { byOrder } from "../../../../shared/lib/ordered-items";
import { toErEntityPosition, type ErDiagramModel } from "../../../../entities/er-diagram";
import type { ErDiagramSelection } from "../../model/studio-tools/element-selection";
import { toParallelEdgeOffsets } from "../flowchart-canvas/flow-edge-routing";
import type { ErCanvasNode, ErRelationshipEdge } from "./er-canvas-types";
import type { ErDiagramCanvasActions } from "./er-diagram-actions";

/** 関係の線は、エンティティの箱より奥に描く。 */
const relationshipZIndex = 0;
const entityZIndex = 10;

/** 保存される図から、キャンバスに出すエンティティの箱を作る。 */
export function toErCanvasNodes({
  actions,
  model,
  selection,
}: {
  readonly actions: ErDiagramCanvasActions;
  readonly model: ErDiagramModel;
  readonly selection: ErDiagramSelection | undefined;
}): ErCanvasNode[] {
  return model.entities.toSorted(byOrder).map((entity) => {
    const selected = selection?.type === "entity" && selection.id === entity.id;
    return {
      ariaLabel: t("{0} エンティティ", entity.name),
      data: { actions, entity, isEditing: selected },
      id: entity.id,
      position: toErEntityPosition(entity),
      selected,
      type: "er-entity",
      zIndex: entityZIndex,
    };
  });
}

/** 保存される図の関係から、キャンバスに出す線を作る。道筋は線の部品が箱の位置から決める。 */
export function toErRelationshipEdges({
  model,
  onSelect,
  selection,
}: {
  readonly model: ErDiagramModel;
  readonly onSelect: (relationshipId: string) => void;
  readonly selection: ErDiagramSelection | undefined;
}): ErRelationshipEdge[] {
  const entityIds = new Set(model.entities.map((entity) => entity.id));
  const relationships = model.relationships
    .toSorted(byOrder)
    .filter(
      (relationship) =>
        entityIds.has(relationship.fromEntityId) && entityIds.has(relationship.toEntityId),
    );
  const offsets = toParallelEdgeOffsets(
    relationships.map(({ fromEntityId, id, toEntityId }) => ({
      id,
      source: fromEntityId,
      target: toEntityId,
    })),
  );
  return relationships.map((relationship) => {
    const selected = selection?.type === "relationship" && selection.id === relationship.id;
    return {
      data: { onSelect, parallelOffset: offsets.get(relationship.id) ?? 0, relationship },
      id: relationship.id,
      selected,
      source: relationship.fromEntityId,
      target: relationship.toEntityId,
      type: "er-relationship",
      zIndex: selected ? relationshipZIndex + 1 : relationshipZIndex,
    };
  });
}
