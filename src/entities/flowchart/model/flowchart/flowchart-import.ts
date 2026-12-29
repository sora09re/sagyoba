import { t } from "../../../../shared/lib/i18n";
import { parseMermaidImport } from "../../../../shared/lib/diagram-core";
import type { FlowDB } from "mermaid/dist/diagrams/flowchart/flowDb.js";
import type { FlowEdge } from "mermaid/dist/diagrams/flowchart/types.js";
import {
  fromC4EdgeLabel,
  fromC4GroupLabel,
  fromC4NodeLabel,
  inferC4Mode,
  readFlowchartModeComment,
} from "./c4-mermaid-import";
import { removeDisallowedGroups } from "./flowchart-group-mode";
import { layoutImportedFlowchart } from "./flowchart-layout-comments";
import {
  isC4Mode,
  resolveFlowchartNodeKindByMermaidClass,
  type FlowchartNodeKindDefinition,
} from "./flowchart-node-kinds";
import { toImportedNodeColor, toImportedNodeShape } from "./flowchart-import-appearance";
import type {
  EdgeType,
  FlowchartDiagram,
  FlowchartDirection,
  FlowchartGroup,
  FlowchartMode,
  FlowchartNode,
  NodeShape,
} from "../studio-file/types";
import { untitledImportTitles } from "../studio-file/untitled-import";

export { writeFlowchartLayoutComments } from "./flowchart-layout-comments";

export async function importFlowchartMermaid(source: string): Promise<FlowchartDiagram> {
  const { code, parsed } = await parseMermaidImport(source);
  return importFlowchartDatabase(parsed, code);
}

/**
 * Mermaid の flowchart を図にする。sagyoba が書き出した C4 の図（モードの印や C4 の classDef つき）は、
 * 同じ段階の C4 の図に戻し、ラベルを名前・技術・説明に分け直す。
 */
export function importFlowchartDatabase(
  parsed: Awaited<ReturnType<typeof parseMermaidImport>>["parsed"],
  code = "",
): FlowchartDiagram {
  if (!parsed.type.startsWith("flowchart")) {
    throw new Error(t("flowchart または graph のコードを入力してください。"));
  }
  // Mermaid's diagram registry exposes the database as DiagramDB, without flowchart methods.
  const db = parsed.db;
  if (!isFlowDb(db)) throw new Error(t("フローチャートのデータを読み取れませんでした。"));
  const direction = toDirection(db.getDirection());
  const subgraphs = db.getSubGraphs();
  const groupIds = new Set(subgraphs.map((group) => group.id));
  const groupByChild = new Map(
    subgraphs.flatMap((group) => group.nodes.map((id) => [id, group.id] as const)),
  );
  const vertices = [...db.getVertices().values()].filter((node) => !groupIds.has(node.id));
  if (vertices.length === 0) {
    throw new Error(t("ノードがある flowchart を入力してください。"));
  }
  const kinds = vertices.map((node) => resolveFlowchartNodeKindByMermaidClass(node.classes));
  const mode = readFlowchartModeComment(code) ?? inferC4Mode(kinds) ?? "standard";
  const now = new Date().toISOString();
  const diagram: FlowchartDiagram = {
    id: crypto.randomUUID(),
    title: db.getDiagramTitle() || untitledImportTitles.flowchart,
    type: "flowchart",
    mode,
    direction,
    createdAt: now,
    updatedAt: now,
    groups: subgraphs.map((group, order) => {
      const content = toGroupContent(toPlainLabel(group.title), mode, group.classes);

      return {
        id: group.id,
        kind: content.kind,
        label: content.label,
        technology: content.technology,
        instances: content.instances,
        order,
        parentGroupId: groupByChild.get(group.id),
        direction: group.dir === undefined ? undefined : toDirection(group.dir),
      };
    }),
    nodes: vertices.map((node, order) => {
      const content = toNodeContent(
        toPlainLabel(node.text ?? node.id),
        toImportedNodeShape(node.type),
        {
          kind: kinds[order],
          mode,
        },
      );

      return {
        id: node.id,
        color: toImportedNodeColor(node.styles, mode),
        description: content.description,
        kind: content.kind,
        label: content.label,
        shape: content.shape,
        technology: content.technology,
        groupId: groupByChild.get(node.id),
        order,
        position: { x: 0, y: 0 },
      };
    }),
    edges: toEdges(db.getEdges(), groupIds, isC4Mode(mode)),
  };

  return layoutImportedFlowchart(removeDisallowedGroups(diagram), code);
}

function toEdges(
  edges: readonly FlowEdge[],
  groupIds: ReadonlySet<string>,
  isC4: boolean,
): FlowchartDiagram["edges"] {
  return edges.map((edge, order) => {
    const content = toEdgeContent(toPlainLabel(edge.text), isC4);

    return {
      id: `import_edge_${order}`,
      from: { id: edge.start, type: groupIds.has(edge.start) ? "group" : "node" },
      to: { id: edge.end, type: groupIds.has(edge.end) ? "group" : "node" },
      label: content.label,
      technology: content.technology,
      type: toEdgeType(edge),
      order,
    };
  });
}

function toNodeContent(
  text: string,
  shape: NodeShape,
  c4: { readonly kind: FlowchartNodeKindDefinition | undefined; readonly mode: FlowchartMode },
): Pick<FlowchartNode, "description" | "kind" | "label" | "shape" | "technology"> {
  if (!isC4Mode(c4.mode) || c4.kind === undefined) {
    return { label: text, shape };
  }

  return { ...fromC4NodeLabel(text, c4.kind), kind: c4.kind.id, shape: c4.kind.shape };
}

function toEdgeContent(
  text: string,
  isC4: boolean,
): Pick<FlowchartDiagram["edges"][number], "label" | "technology"> {
  return isC4 ? fromC4EdgeLabel(text) : { label: text };
}

function toGroupContent(
  text: string,
  mode: FlowchartMode,
  classNames: readonly string[],
): Pick<FlowchartGroup, "instances" | "kind" | "label" | "technology"> {
  return isC4Mode(mode) ? fromC4GroupLabel(text, mode, classNames) : { label: text };
}

function toDirection(direction: string | undefined): FlowchartDirection {
  return direction === "LR" || direction === "RL" || direction === "BT" ? direction : "TB";
}

function toPlainLabel(label: string): string {
  const html = label
    .replaceAll("ﬂ°°", "&#")
    .replaceAll("ﬂ°", "&")
    .replaceAll("¶ß", ";")
    .replaceAll(/<br\s*\/?\s*>/giu, "\n");
  const document = new DOMParser().parseFromString(`<body>${html}`, "text/html");
  return document.body.textContent ?? "";
}

function toEdgeType(edge: FlowEdge): EdgeType {
  if (edge.stroke === "invisible") return "invisible-line";
  if (edge.stroke === "dotted" || edge.stroke === "thick") return toStyledEdgeType(edge);
  const types: Readonly<Record<string, EdgeType>> = {
    arrow_open: "normal-line",
    arrow_point: "normal-arrow",
    arrow_circle: "circle-arrow",
    arrow_cross: "cross-arrow",
    double_arrow_point: "bidirectional-arrow",
    double_arrow_circle: "bidirectional-circle",
    double_arrow_cross: "bidirectional-cross",
  };
  const type = types[edge.type ?? "arrow_point"];
  if (type === undefined) throw new Error(t("未対応の矢印です: {0}", edge.type));
  return type;
}

function toStyledEdgeType(edge: FlowEdge): EdgeType {
  const plain = edge.type === "arrow_open";
  if (!plain && edge.type !== "arrow_point") {
    throw new Error(t("点線・太線の双方向矢印や丸・バツ付き線には未対応です。"));
  }
  if (edge.stroke === "dotted") return plain ? "dotted-line" : "dotted-arrow";
  return plain ? "thick-line" : "thick-arrow";
}

function isFlowDb(db: object): db is FlowDB {
  return (
    "getVertices" in db &&
    typeof db.getVertices === "function" &&
    "getEdges" in db &&
    typeof db.getEdges === "function" &&
    "getSubGraphs" in db &&
    typeof db.getSubGraphs === "function"
  );
}
