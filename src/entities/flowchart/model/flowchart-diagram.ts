import { renameDiffDocument } from "./diff-document";
import { renameHtmlDocument } from "./html-document";
import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "./diagram-element-id";
import {
  createMarkdownFromTemplate,
  isChatDocument,
  isKanbanDocument,
  renameMarkdownDocument,
  retitleMarkdownCopy,
} from "./markdown-document";
import { createTableFromTemplate } from "./table-document";
import { toMermaidElementIds } from "./flowchart-mermaid";
import { getNextOrder, swapAdjacentOrder } from "./ordered-items";
import type {
  StudioFile,
  FlowchartDiagram,
  StudioFileSummary,
  FlowchartNodeColor,
  FlowchartNodeKind,
  FlowchartPosition,
  NodeShape,
  TextDiagram,
} from "./types";
import { resolveFlowchartNodeKind } from "./flowchart-node-kinds";

export { addEdge, bendEdge, updateEdge } from "./flowchart-edge";

export function createStudioFileFromTemplate(
  template: StudioFile,
  input: { readonly id: string; readonly title: string; readonly now: string },
): StudioFile {
  if (template.type === "markdown") return createMarkdownFromTemplate(template, input);
  if (template.type === "table") return createTableFromTemplate(template, input);

  if (template.type === "diff" || template.type === "html") {
    return { ...template, createdAt: input.now, id: input.id, updatedAt: input.now };
  }

  if (template.type === "sequence") {
    return {
      ...template,
      id: input.id,
      title: input.title,
      participants: template.participants.map((participant) => ({ ...participant })),
      messages: template.messages.map((message) => ({ ...message })),
      extensions: template.extensions?.map((extension) => ({ ...extension })),
      createdAt: input.now,
      updatedAt: input.now,
    };
  }

  if (template.type !== "flowchart") {
    return createTextDiagramFromTemplate(template, input);
  }

  return createFlowchartDiagramFromTemplate(template, input);
}

export function toStudioFileSummary(diagram: StudioFile): StudioFileSummary {
  return {
    id: diagram.id,
    isChat: isChatDocument(diagram) ? true : undefined,
    isKanban: isKanbanDocument(diagram) ? true : undefined,
    mode: diagram.type === "flowchart" ? diagram.mode : undefined,
    title: diagram.title,
    type: diagram.type,
    updatedAt: diagram.updatedAt,
  };
}

export function withUpdatedAt<TDiagram extends StudioFile>(
  diagram: TDiagram,
  updatedAt: string,
): TDiagram {
  return {
    ...diagram,
    updatedAt,
  };
}

export function renameDiagram<TDiagram extends StudioFile>(
  diagram: TDiagram,
  title: string,
): TDiagram {
  return {
    ...diagram,
    title,
  };
}

/** 名前を変える。ノートと HTML と差分の名前は文の中にあるので、文も変わる。 */
export function retitleStudioFile(diagram: StudioFile, title: string): StudioFile {
  if (diagram.type === "diff") return renameDiffDocument(diagram, title);
  if (diagram.type === "html") return renameHtmlDocument(diagram, title);
  return diagram.type === "markdown"
    ? renameMarkdownDocument(diagram, title)
    : renameDiagram(diagram, title);
}

/** 複製したファイルに名前を付ける。HTML と差分は、中の名前も含めてそのまま写す。 */
export function retitleFileCopy(file: StudioFile, title: string): StudioFile {
  if (file.type === "diff" || file.type === "html") return file;
  return file.type === "markdown" ? retitleMarkdownCopy(file, title) : renameDiagram(file, title);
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
    shape: kind?.shape ?? "process",
  };
}

function createFlowchartDiagramFromTemplate(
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

function createTextDiagramFromTemplate(
  template: TextDiagram,
  input: { readonly id: string; readonly title: string; readonly now: string },
): TextDiagram {
  return {
    ...template,
    id: input.id,
    title: input.title,
    createdAt: input.now,
    updatedAt: input.now,
  };
}
