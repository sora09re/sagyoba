import { useRef } from "react";
import type { FlowchartDiagram } from "@/entities/flowchart";

export type NodePositionUpdate = {
  /** 離した場所で入ったグループ。所属が変わらないときは undefined。 */
  readonly groupId?: string;
  readonly nodeId: string;
  readonly x: number;
  readonly y: number;
};

type UseNodePositionDraftInput = {
  readonly pushUndoEntry: (diagram: FlowchartDiagram) => void;
  /** 編集のもとにする最新の図を読む。 */
  readonly readLatestDiagram: () => FlowchartDiagram | undefined;
  readonly saveDiagram: (diagram: FlowchartDiagram) => Promise<FlowchartDiagram>;
};

const noUpdatedDiagram: FlowchartDiagram | undefined = undefined;

export function useNodePositionDraft({
  pushUndoEntry,
  readLatestDiagram,
  saveDiagram,
}: UseNodePositionDraftInput) {
  const nodeDragStartDiagramRef = useRef<FlowchartDiagram | undefined>(noUpdatedDiagram);

  const commitNodePositions = (
    updates: readonly NodePositionUpdate[],
  ): Promise<FlowchartDiagram | undefined> => {
    const beforeDragDiagram = nodeDragStartDiagramRef.current;
    const currentDiagram = readLatestDiagram();
    nodeDragStartDiagramRef.current = undefined;

    if (beforeDragDiagram === undefined || currentDiagram === undefined) {
      return Promise.resolve(noUpdatedDiagram);
    }

    const nextDiagram = updateNodePositions(currentDiagram, updates);

    if (hasSameNodePositions(beforeDragDiagram, nextDiagram)) {
      return Promise.resolve(nextDiagram);
    }

    pushUndoEntry(beforeDragDiagram);
    return saveDiagram(nextDiagram);
  };

  return {
    beginNodeMove: () => {
      nodeDragStartDiagramRef.current = readLatestDiagram();
    },
    commitNodePositions,
  };
}

function updateNodePositions(
  diagram: FlowchartDiagram,
  updates: readonly NodePositionUpdate[],
): FlowchartDiagram {
  if (updates.length === 0) {
    return diagram;
  }

  const updateByNodeId = new Map(updates.map((update) => [update.nodeId, update]));

  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      const update = updateByNodeId.get(node.id);

      if (update === undefined) {
        return node;
      }

      return {
        ...node,
        groupId: update.groupId ?? node.groupId,
        position: { x: update.x, y: update.y },
      };
    }),
  };
}

function hasSameNodePositions(left: FlowchartDiagram, right: FlowchartDiagram): boolean {
  return left.nodes.every((leftNode) => {
    const rightNode = right.nodes.find((node) => node.id === leftNode.id);

    return (
      rightNode !== undefined &&
      rightNode.groupId === leftNode.groupId &&
      rightNode.position.x === leftNode.position.x &&
      rightNode.position.y === leftNode.position.y
    );
  });
}
