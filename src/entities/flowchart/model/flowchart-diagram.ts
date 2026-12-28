import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "../../../shared/lib/available-id";
import { toMermaidElementIds } from "./flowchart-mermaid";
import { getNextOrder, swapAdjacentOrder } from "../../../shared/lib/ordered-items";
import type {
  FlowchartDiagram,
  FlowchartNodeColor,
  FlowchartNodeKind,
  FlowchartPosition,
  NodeShape,
} from "./types";
import { getDefaultNodeShape, resolveFlowchartNodeKind } from "./flowchart-node-kinds";

export { addEdge, bendEdge, updateEdge } from "./flowchart-edge";

export function createFlowchartDiagramFromTemplate(
  template: FlowchartDiagram,
  input: { readonly id: string; readonly title: string; readonly now: string },
): FlowchartDiagram {
  return {
    ...template,
    id: input.id,
    title: input.title,
    groups: template.groups?.map((group) => ({ ...group })),
    nodes: template.nodes.map((node) => ({ ...node, position: { ...node.position } })),
    edges: template.edges.map((edge) => ({ ...edge })),
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function renameNode(
  diagram: FlowchartDiagram,
  input: { readonly nodeId: string; readonly label: string },
): FlowchartDiagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      if (node.id !== input.nodeId) {
        return node;
      }

      return {
        ...node,
        label: input.label,
      };
    }),
  };
}

/** C4 の要素の技術と説明を変える。渡さなかった項目はそのまま残す。 */
export function updateNodeDetails(
  diagram: FlowchartDiagram,
  input: {
    readonly description?: string;
    readonly nodeId: string;
    readonly technology?: string;
  },
): FlowchartDiagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      if (node.id !== input.nodeId) {
        return node;
      }

      return {
        ...node,
        description: input.description ?? node.description,
        technology: input.technology ?? node.technology,
      };
    }),
  };
}

export function changeNodeShape(
  diagram: FlowchartDiagram,
  input: { readonly nodeId: string; readonly shape: NodeShape },
): FlowchartDiagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      if (node.id !== input.nodeId) {
        return node;
      }

      return {
        ...node,
        shape: input.shape,
      };
    }),
  };
}

/** 箱の色を変える。undefined なら、色のない箱に戻す。 */
export function changeNodeColor(
  diagram: FlowchartDiagram,
  input: { readonly color: FlowchartNodeColor | undefined; readonly nodeId: string },
): FlowchartDiagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) =>
      node.id === input.nodeId ? { ...node, color: input.color } : node,
    ),
  };
}

export function changeNodeKind(
  diagram: FlowchartDiagram,
  input: { readonly kind: FlowchartNodeKind; readonly nodeId: string },
): FlowchartDiagram {
  const kind = resolveFlowchartNodeKind(input.kind, diagram.mode);

  if (kind === undefined) {
    return diagram;
  }

  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      if (node.id !== input.nodeId) {
        return node;
      }

      const previousKind = resolveFlowchartNodeKind(node.kind);

      return {
        ...node,
        kind: kind.id,
        // 名前が前の種類の既定の名前のままなら、新しい種類の既定の名前にそろえる。
        label: node.label === previousKind?.defaultLabel ? kind.defaultLabel : node.label,
        shape: kind.shape,
      };
    }),
  };
}

export function moveNodePosition(
  diagram: FlowchartDiagram,
  input: { readonly nodeId: string; readonly x: number; readonly y: number },
): FlowchartDiagram {
  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      if (node.id !== input.nodeId) {
        return node;
      }

      return {
        ...node,
        position: { x: input.x, y: input.y },
      };
    }),
  };
}

export function moveNode(
  diagram: FlowchartDiagram,
  input: { readonly direction: "down" | "up"; readonly nodeId: string },
): FlowchartDiagram {
  const nodes = swapAdjacentOrder(diagram.nodes, input.nodeId, input.direction === "up" ? -1 : 1);

  return nodes === diagram.nodes ? diagram : { ...diagram, nodes };
}

export function addNode(
  diagram: FlowchartDiagram,
  input: { readonly position?: FlowchartPosition } = {},
): FlowchartDiagram {
  const id = createAvailableId("node", toMermaidElementIds(diagram));
  const order = getNextOrder(diagram.nodes);

  return {
    ...diagram,
    nodes: [...diagram.nodes, createNewNode(diagram, id, order, input.position)],
  };
}

function createNewNode(
  diagram: FlowchartDiagram,
  id: string,
  order: number,
  position: FlowchartPosition | undefined,
): FlowchartDiagram["nodes"][number] {
  const kind = resolveFlowchartNodeKind(undefined, diagram.mode);

  return {
    id,
    kind: kind?.id,
    label: kind?.defaultLabel ?? t("新しいノード"),
    order,
    position: position ?? { x: 120, y: 80 + order * 80 },
    shape: kind?.shape ?? getDefaultNodeShape(diagram.mode),
  };
}
