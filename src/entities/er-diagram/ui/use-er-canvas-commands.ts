import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useState, type RefObject } from "react";
import {
  addErDiagramEntity,
  addErDiagramRelationship,
  moveErDiagramEntities,
} from "../model/er-diagram-editing";
import { layoutErDiagram } from "../model/er-diagram-layout";
import { toErEntitySize } from "../model/er-diagram-geometry";
import type { ErDiagram } from "../model/types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";
import {
  findDroppedNodes,
  roundPosition,
  toElementCenter,
  usePaneDoubleClick,
  fitCanvas,
  findCreatedId,
  useAutoLayout,
} from "../../../shared/ui/canvas";
import type { ErCanvasNode, ErDiagramCanvasProps, ErRelationshipEdge } from "./er-canvas-types";

type Instance = ReactFlowInstance<ErCanvasNode, ErRelationshipEdge>;

/** エンティティ・関係の追加、関係をつなぐ操作、ドラッグした位置の保存、自動整列。 */
export function useErCanvasCommands(
  props: ErDiagramCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
) {
  const { onEdit } = props;
  const [instance, setInstance] = useState<Instance | undefined>();
  const autoLayout = useAutoLayout(
    () => onEdit(layoutErDiagram),
    () => {
      fitCanvas(instance);
    },
  );
  const addEntityAt = (screenPoint: TextDiagramPosition) => {
    const point = instance?.screenToFlowPosition(screenPoint);
    void onEdit((current) => addEntityAtPoint(current, point)).then((next) => {
      const id = findCreatedId(props.diagram.erModel.entities, next?.erModel.entities);
      if (id !== undefined) props.onSelect({ id, type: "entity" });
    });
  };
  const addRelationship = (fromEntityId: string | undefined, toEntityId?: string) => {
    void onEdit((current) =>
      addErDiagramRelationship(current, {
        fromEntityId,
        toCardinality: "zero-or-more",
        toEntityId,
      }),
    ).then((next) => {
      const id = findCreatedId(props.diagram.erModel.relationships, next?.erModel.relationships);
      if (id !== undefined) props.onSelect({ id, type: "relationship" });
    });
  };
  const connectEntities = ({ source, target }: Pick<Connection, "source" | "target">) => {
    if (source !== target) addRelationship(source, target);
  };

  return {
    addEntityAtCenter: () => {
      addEntityAt(toElementCenter(canvasRef.current));
    },
    addRelationship: () => {
      addRelationship(props.selection?.type === "entity" ? props.selection.id : undefined);
    },
    autoLayout,
    handleConnect: connectEntities,
    /** つなぐ点でなく箱の上で離しても、その箱につなぐ。 */
    handleConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const dropped = findDroppedNodes(instance, event, state);
      if (dropped !== undefined) connectEntities(dropped);
    },
    /** ドラッグを離したら、動かしたエンティティの位置を1回の編集として保存する。 */
    handleNodeDragStop: (_: unknown, _node: unknown, nodes: readonly ErCanvasNode[]) => {
      const positions = new Map(nodes.map((node) => [node.id, roundPosition(node.position)]));
      void onEdit((current) => moveErDiagramEntities(current, positions));
    },
    handlePaneClick: usePaneDoubleClick(addEntityAt, props.onClearSelection),
    setInstance,
  };
}

/** 点の場所を真ん中にしてエンティティを足す。 */
function addEntityAtPoint(diagram: ErDiagram, point: TextDiagramPosition | undefined) {
  if (point === undefined) return addErDiagramEntity(diagram);
  const { height, width } = toErEntitySize({ attributes: [] });
  return addErDiagramEntity(diagram, {
    position: roundPosition({ x: point.x - width / 2, y: point.y - height / 2 }),
  });
}
