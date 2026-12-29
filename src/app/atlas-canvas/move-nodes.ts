import type { FlowchartDiagram } from "@/entities/flowchart";
import type { NodePositionUpdate } from "@/pages/studio-page";

/** 下書きに残した位置を、元の図に入れる。下書きにないノードは元の位置のまま。 */
export function applyDraftPositions(
  diagram: FlowchartDiagram,
  positions: ReadonlyMap<string, { readonly x: number; readonly y: number }>,
): FlowchartDiagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      const position = positions.get(node.id);
      return position === undefined
        ? node
        : { ...node, position: { x: position.x, y: position.y } };
    }),
  };
}

/**
 * ドラッグで動かしたノードの位置だけを図に入れる。埋め込みの図では中身を変えないので、
 * グループの出入り（groupId）は使わない。位置が変わらなければ undefined を返す。
 */
export function moveNodes(
  diagram: FlowchartDiagram,
  updates: readonly NodePositionUpdate[],
): FlowchartDiagram | undefined {
  const updateById = new Map(updates.map((update) => [update.nodeId, update]));
  let moved = false;
  const nodes = diagram.nodes.map((node) => {
    const update = updateById.get(node.id);
    if (update === undefined || (update.x === node.position.x && update.y === node.position.y)) {
      return node;
    }
    moved = true;
    return { ...node, position: { x: update.x, y: update.y } };
  });

  return moved ? { ...diagram, nodes, updatedAt: new Date().toISOString() } : undefined;
}
