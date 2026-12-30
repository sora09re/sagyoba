import type { Edge, Node } from "@xyflow/react";
import type {
  ErDiagram,
  ErDiagramEntity,
  ErDiagramRelationship,
} from "../../../../entities/flowchart";
import type { ErDiagramSelection } from "../../model/studio-tools/element-selection";
import type { ErCanvasEditor, ErDiagramCanvasActions } from "./er-diagram-actions";

export type { ErCanvasEditor } from "./er-diagram-actions";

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

export type ErDiagramCanvasProps = {
  readonly diagram: ErDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: ErCanvasEditor;
  readonly onSelect: (selection: ErDiagramSelection) => void;
  readonly selection: ErDiagramSelection | undefined;
};
