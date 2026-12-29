import type {
  FlowchartDiagram,
  FlowchartEdge,
  FlowchartNode,
  FlowchartPosition,
} from "../studio-file/types";

const defaultPasteOffset = { x: 32, y: 32 };

export type FlowchartFragment = {
  readonly diagramId: string;
  readonly nodes: readonly FlowchartNode[];
  readonly edges: readonly FlowchartEdge[];
};

export function copyFlowchartNodes(
  diagram: FlowchartDiagram,
  nodeIds: readonly string[],
): FlowchartFragment {
  const selected = new Set(nodeIds);
  const nodes = diagram.nodes.filter((node) => selected.has(node.id));
  const ids = new Set(nodes.map((node) => node.id));
  return {
    diagramId: diagram.id,
    nodes: structuredClone(nodes),
    edges: diagram.edges
      .filter((edge) => {
        const { from, to } = edge;
        return from.type === "node" && to.type === "node" && ids.has(from.id) && ids.has(to.id);
      })
      .map((edge) => structuredClone(edge)),
  };
}

export function pasteFlowchartNodes(
  diagram: FlowchartDiagram,
  fragment: FlowchartFragment,
  offset: FlowchartPosition = defaultPasteOffset,
): FlowchartDiagram {
  if (fragment.nodes.length === 0) return diagram;
  const ids = new Map(fragment.nodes.map((node) => [node.id, `node_${crypto.randomUUID()}`]));
  const groupIds = new Set((diagram.groups ?? []).map((group) => group.id));
  const nodeOrder = nextOrder(diagram.nodes);
  const edgeOrder = nextOrder(diagram.edges);
  const nodes = fragment.nodes.map((node, index) => ({
    ...node,
    id: ids.get(node.id) ?? node.id,
    groupId:
      fragment.diagramId === diagram.id && groupIds.has(node.groupId ?? "")
        ? node.groupId
        : undefined,
    position: { x: node.position.x + offset.x, y: node.position.y + offset.y },
    order: nodeOrder + index,
  }));
  const edges = fragment.edges.flatMap((edge, index) => {
    const from = ids.get(edge.from.id);
    const to = ids.get(edge.to.id);
    if (from === undefined || to === undefined) return [];
    return [
      {
        ...edge,
        id: `edge_${crypto.randomUUID()}`,
        from: { id: from, type: "node" as const },
        to: { id: to, type: "node" as const },
        order: edgeOrder + index,
      },
    ];
  });
  return { ...diagram, nodes: [...diagram.nodes, ...nodes], edges: [...diagram.edges, ...edges] };
}

function nextOrder(elements: readonly { readonly order: number }[]): number {
  return elements.reduce((order, element) => Math.max(order, element.order + 1), 0);
}
