import {
  addErDiagramAttribute,
  removeErDiagramAttribute,
  removeErDiagramElements,
  updateErDiagramAttribute,
  updateErDiagramEntity,
  updateErDiagramRelationship,
  type ErDiagram,
  type ErDiagramAttribute,
  type ErDiagramRelationship,
} from "../../../../entities/flowchart";
import type { ErDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";

/** 図を1回編集する（元に戻す1回分）。編集後の図を返す。 */
export type ErCanvasEditor = (edit: ErDiagramEdit) => Promise<ErDiagram | undefined>;

/** エンティティと属性と関係の中身を変える操作。キャンバスの中の入力欄と編集の吹き出しで使う。 */
export type ErDiagramCanvasActions = {
  readonly onAddAttribute: (entityId: string) => void;
  readonly onChangeAttribute: (
    entityId: string,
    attributeId: string,
    input: Partial<Pick<ErDiagramAttribute, "key" | "name" | "nullable" | "type">>,
  ) => void;
  readonly onChangeRelationship: (
    relationshipId: string,
    input: Partial<
      Pick<
        ErDiagramRelationship,
        | "fromCardinality"
        | "fromEntityId"
        | "identifying"
        | "label"
        | "toCardinality"
        | "toEntityId"
      >
    >,
  ) => void;
  readonly onRemoveAttribute: (entityId: string, attributeId: string) => void;
  readonly onRemoveEntity: (entityId: string) => void;
  readonly onRemoveRelationship: (relationshipId: string) => void;
  readonly onRenameEntity: (entityId: string, name: string) => void;
};

/** どの操作も図への1回の編集（元に戻す1回分）にする。 */
export function toErDiagramActions(onEdit: ErCanvasEditor): ErDiagramCanvasActions {
  const edit = (update: Parameters<ErCanvasEditor>[0]) => {
    void onEdit(update);
  };
  return {
    onAddAttribute: (entityId) => {
      edit((current) => addErDiagramAttribute(current, { entityId }));
    },
    onChangeAttribute: (entityId, attributeId, input) => {
      edit((current) => updateErDiagramAttribute(current, { attributeId, entityId, ...input }));
    },
    onChangeRelationship: (relationshipId, input) => {
      edit((current) => updateErDiagramRelationship(current, { relationshipId, ...input }));
    },
    onRemoveAttribute: (entityId, attributeId) => {
      edit((current) => removeErDiagramAttribute(current, { attributeId, entityId }));
    },
    onRemoveEntity: (entityId) => {
      edit((current) =>
        removeErDiagramElements(current, { entityIds: [entityId], relationshipIds: [] }),
      );
    },
    onRemoveRelationship: (relationshipId) => {
      edit((current) =>
        removeErDiagramElements(current, { entityIds: [], relationshipIds: [relationshipId] }),
      );
    },
    onRenameEntity: (entityId, name) => {
      edit((current) => updateErDiagramEntity(current, { entityId, name }));
    },
  };
}
