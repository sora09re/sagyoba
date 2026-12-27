import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useState, type RefObject } from "react";
import {
  addErDiagramEntity,
  addErDiagramRelationship,
  layoutErDiagram,
  moveErDiagramEntities,
  toErEntitySize,
  type ErDiagram,
  type TextDiagramPosition,
} from "../../../../entities/flowchart";
import {
  findNodeAt,
  roundPosition,
  toElementCenter,
  toEventPoint,
  usePaneDoubleClick,
  waitForFrame,
} from "../common/canvas-pointer";
import type { ErCanvasNode, ErDiagramCanvasProps, ErRelationshipEdge } from "./er-canvas-types";
import { fitCanvas } from "../common/canvas-fit";

type Instance = ReactFlowInstance<ErCanvasNode, ErRelationshipEdge>;

/** エンティティ・関係の追加、関係をつなぐ操作、ドラッグした位置の保存、自動整列。 */
export function useErCanvasCommands(
  props: ErDiagramCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
) {
  const { onEdit } = props;
  const [instance, setInstance] = useState<Instance | undefined>();
  const [isArranging, setIsArranging] = useState(false);
  const addEntityAt = (screenPoint: TextDiagramPosition) => {
    const point = instance?.screenToFlowPosition(screenPoint);
    void onEdit((current) => addEntityAtPoint(current, point)).then((next) => {
      const id = findCreatedId(props.diagram, next, "entities");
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
      const id = findCreatedId(props.diagram, next, "relationships");
      if (id !== undefined) props.onSelect({ id, type: "relationship" });
    });
  };

  return {
    addEntityAtCenter: () => {
      addEntityAt(toElementCenter(canvasRef.current));
    },
    addRelationship: () => {
      addRelationship(props.selection?.type === "entity" ? props.selection.id : undefined);
    },
    autoLayout: {
      arrange: () => {
        setIsArranging(true);
        void onEdit(layoutErDiagram)
          .then(waitForFrame)
          .then(() => {
            fitCanvas(instance);
          })
          .finally(() => {
            setIsArranging(false);
          });
      },
      busy: isArranging,
    },
    handleConnect: ({ source, target }: Connection) => {
      if (source !== target) addRelationship(source, target);
    },
    /** つなぐ点でなく箱の上で離しても、その箱につなぐ。 */
    handleConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const point = toEventPoint(event);
      if (state.isValid === true || state.fromNode === null) return;
      if (instance === undefined || point === undefined) return;
      const target = findNodeAt(instance, instance.screenToFlowPosition(point));
      if (target !== undefined && target !== state.fromNode.id) {
        addRelationship(state.fromNode.id, target);
      }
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

function findCreatedId(
  before: ErDiagram,
  after: ErDiagram | undefined,
  kind: "entities" | "relationships",
): string | undefined {
  const previous = new Set(before.erModel[kind].map((item) => item.id));
  return after?.erModel[kind].map((item) => item.id).find((id) => !previous.has(id));
}

/** 点の場所を真ん中にしてエンティティを足す。 */
function addEntityAtPoint(diagram: ErDiagram, point: TextDiagramPosition | undefined) {
  if (point === undefined) return addErDiagramEntity(diagram);
  const { height, width } = toErEntitySize({ attributes: [] });
  return addErDiagramEntity(diagram, {
    position: roundPosition({ x: point.x - width / 2, y: point.y - height / 2 }),
  });
}
