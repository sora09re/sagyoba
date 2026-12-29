import type { FlowchartDiagram } from "../studio-file/types";

export function removeNode(
  diagram: FlowchartDiagram,
  input: { readonly nodeId: string },
): FlowchartDiagram {
  return {
    ...diagram,
    edges: diagram.edges.filter(
      (edge) => !isEdgeConnectedToElement(edge, { id: input.nodeId, type: "node" }),
    ),
    nodes: diagram.nodes.filter((node) => node.id !== input.nodeId),
  };
}

/**
 * 複数のノードと矢印を1回の変更で削除する。消したノードにつないだ矢印も消す。
 * 何も消えない場合は、元の図をそのまま返す。
 */
export function removeElements(
  diagram: FlowchartDiagram,
  input: { readonly edgeIds?: readonly string[]; readonly nodeIds?: readonly string[] },
): FlowchartDiagram {
  const nodeIdSet = new Set(input.nodeIds ?? []);
  const edgeIdSet = new Set(input.edgeIds ?? []);
  const nodes = diagram.nodes.filter((node) => !nodeIdSet.has(node.id));
  const edges = diagram.edges.filter(
    (edge) =>
      !edgeIdSet.has(edge.id) &&
      ![...nodeIdSet].some((nodeId) =>
        isEdgeConnectedToElement(edge, { id: nodeId, type: "node" }),
      ),
  );

  if (nodes.length === diagram.nodes.length && edges.length === diagram.edges.length) {
    return diagram;
  }

  return { ...diagram, edges, nodes };
}

export function removeEdge(
  diagram: FlowchartDiagram,
  input: { readonly edgeId: string },
): FlowchartDiagram {
  return {
    ...diagram,
    edges: diagram.edges.filter((edge) => edge.id !== input.edgeId),
  };
}

function isEdgeConnectedToElement(
  edge: FlowchartDiagram["edges"][number],
  element: { readonly id: string; readonly type: "group" | "node" },
): boolean {
  const { from, to } = edge;

  return (
    (from.type === element.type && from.id === element.id) ||
    (to.type === element.type && to.id === element.id)
  );
}
