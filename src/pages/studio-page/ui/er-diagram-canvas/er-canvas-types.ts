import type { Edge, Node } from "@xyflow/react";
import type {
  ErDiagram,
  ErDiagramEntity,
  ErDiagramRelationship,
} from "../../../../entities/er-diagram";
import type { ErDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import type { ErDiagramSelection } from "../../model/studio-tools/element-selection";
import type { ErDiagramCanvasActions } from "./er-diagram-actions";

type ErEntityData = Record<string, unknown> & {
  readonly actions: ErDiagramCanvasActions;
  readonly entity: ErDiagramEntity;
  /** 主に選んでいるエンティティ。キャンバスの中で名前と属性を書き換えられる。 */
  readonly isEditing: boolean;
};

export type ErCanvasNode = Node<ErEntityData, "er-entity">;

type ErRelationshipData = Record<string, unknown> & {
  readonly onSelect: (relationshipId: string) => void;
  /** 同じ2つのエンティティの間にほかの線があるとき、重ならないように中心線からずらす量。 */
  readonly parallelOffset: number;
  readonly relationship: ErDiagramRelationship;
};

export type ErRelationshipEdge = Edge<ErRelationshipData, "er-relationship">;

/** 図を1回編集する（元に戻す1回分）。編集後の図を返す。 */
export type ErCanvasEditor = (edit: ErDiagramEdit) => Promise<ErDiagram | undefined>;

export type ErDiagramCanvasProps = {
  readonly diagram: ErDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: ErCanvasEditor;
  readonly onSelect: (selection: ErDiagramSelection) => void;
  readonly selection: ErDiagramSelection | undefined;
};
