import { toFlowchartModeComment } from "./c4-mermaid-import";
import { resolveEdgeType } from "./flowchart-edge-types";
import { toC4NodeText, toEdgeDisplayLabel, toGroupDisplayLabel } from "./c4-labels";
import { toTitleLine } from "./class-diagram-mermaid";
import {
  c4GroupMermaidClasses,
  getGroupNotation,
  getFlowchartNodeKindsForMode,
  isC4Mode,
  resolveFlowchartNodeKind,
  type FlowchartNodeKindDefinition,
} from "./flowchart-node-kinds";
import { resolveFlowchartNodeColor, toNodeColorStyle } from "./flowchart-node-colors";
import { resolveNodeShape } from "./flowchart-shapes";
import { resolveEdgeEndpoint } from "./flowchart-edge-endpoint";
import { toLineBreakTags } from "./mermaid-text";
import type { FlowchartDiagram, FlowchartGroup, FlowchartMode, FlowchartNode } from "./types";

export function generateFlowchartMermaid(diagram: FlowchartDiagram): string {
  return [generateFlowchartBody(diagram), ...toNodeColorLines(diagram)].join("\n");
}

/** 箱の色の行。同じ箱への style は後ろの行が勝つので、ファイルでは引き継いだ行より後ろに書く。 */
export function toNodeColorLines(diagram: FlowchartDiagram): readonly string[] {
  if (isC4Mode(diagram.mode)) return [];

  return sortById(diagram.nodes).flatMap((node) => {
    const color = resolveFlowchartNodeColor(node.color);
    return color === undefined
      ? []
      : [`  style ${toMermaidId(node.id)} ${toNodeColorStyle(color)}`];
  });
}

/** 箱の色の行を除いた、図のテキスト。 */
export function generateFlowchartBody(diagram: FlowchartDiagram): string {
  const nodes = diagram.nodes.toSorted((left, right) => left.order - right.order);
  const edges = diagram.edges.toSorted((left, right) => left.order - right.order);

  return [
    ...toTitleLines(diagram),
    `flowchart ${diagram.direction}`,
    ...toFlowchartModeComment(diagram.mode),
    ...toNodeLines(diagram.groups ?? [], nodes, diagram.mode),
    ...edges.map((edge) => {
      const text = toEdgeDisplayLabel(edge);
      const label = text === "" ? "" : `|"${escapeLabel(text)}"|`;
      const from = resolveEdgeEndpoint(edge, "from");
      const to = resolveEdgeEndpoint(edge, "to");

      return `  ${toMermaidId(from.id)} ${resolveEdgeType(edge.type).mermaidOperator}${label} ${toMermaidId(to.id)}`;
    }),
    ...toNodeClassLines(diagram),
  ].join("\n");
}

/**
 * C4 の図は、図の種類と範囲を書いたタイトルを付ける（c4model.com の Notation: 「Every diagram should have a title」）。
 * Mermaid のフロントマターの title に書くと、図の上にタイトルとして描かれる。
 */
function toTitleLines(diagram: FlowchartDiagram): readonly string[] {
  return isC4Mode(diagram.mode) && diagram.title.trim() !== ""
    ? ["---", toTitleLine(diagram.title), "---"]
    : [];
}

function toNodeLines(
  groups: readonly FlowchartGroup[],
  nodes: readonly FlowchartNode[],
  mode: FlowchartMode | undefined,
): readonly string[] {
  const groupIds = new Set(groups.map((group) => group.id));
  const nodesByGroupId = groupNodesByGroupId(groupIds, nodes);
  const groupsByParentId = groupGroupsByParentId(groupIds, groups);
  const rootNodes = nodes.filter(
    (node) => node.groupId === undefined || !groupIds.has(node.groupId),
  );
  const rootGroups = groups.filter(
    (group) => group.parentGroupId === undefined || !groupIds.has(group.parentGroupId),
  );

  return [
    ...rootGroups
      .toSorted((left, right) => left.order - right.order)
      .flatMap((group) =>
        toGroupLines(group, { groups, groupsByParentId, mode, nodesByGroupId }, "  "),
      ),
    ...rootNodes.map((node) => toNodeLine(node, mode, "  ")),
  ];
}

function groupNodesByGroupId(
  groupIds: ReadonlySet<string>,
  nodes: readonly FlowchartNode[],
): Map<string, readonly FlowchartNode[]> {
  const nodesByGroupId = new Map<string, FlowchartNode[]>();

  for (const node of nodes) {
    if (node.groupId === undefined || !groupIds.has(node.groupId)) {
      continue;
    }

    const groupNodes = nodesByGroupId.get(node.groupId);

    if (groupNodes === undefined) {
      nodesByGroupId.set(node.groupId, [node]);
      continue;
    }

    groupNodes.push(node);
  }

  return nodesByGroupId;
}

function groupGroupsByParentId(
  groupIds: ReadonlySet<string>,
  groups: readonly FlowchartGroup[],
): Map<string, readonly FlowchartGroup[]> {
  const groupsByParentId = new Map<string, FlowchartGroup[]>();

  for (const group of groups) {
    if (group.parentGroupId === undefined || !groupIds.has(group.parentGroupId)) {
      continue;
    }

    const childGroups = groupsByParentId.get(group.parentGroupId);

    if (childGroups === undefined) {
      groupsByParentId.set(group.parentGroupId, [group]);
      continue;
    }

    childGroups.push(group);
  }

  return groupsByParentId;
}

type GroupLineContext = {
  readonly groups: readonly FlowchartGroup[];
  readonly groupsByParentId: ReadonlyMap<string, readonly FlowchartGroup[]>;
  readonly mode: FlowchartMode | undefined;
  readonly nodesByGroupId: ReadonlyMap<string, readonly FlowchartNode[]>;
};

function toGroupLines(
  group: FlowchartGroup,
  context: GroupLineContext,
  indent: string,
): readonly string[] {
  const { groupsByParentId, mode, nodesByGroupId } = context;
  const childGroups = (groupsByParentId.get(group.id) ?? []).toSorted(
    (left, right) => left.order - right.order,
  );
  const nodes = nodesByGroupId.get(group.id) ?? [];

  if (nodes.length === 0 && childGroups.length === 0) {
    return [];
  }

  return [
    `${indent}subgraph ${toMermaidId(group.id)}["${escapeLabel(toGroupDisplayLabel(group, context.groups, mode))}"]`,
    ...(group.direction === undefined ? [] : [`${indent}  direction ${group.direction}`]),
    ...childGroups.flatMap((childGroup) => toGroupLines(childGroup, context, `${indent}  `)),
    ...nodes.map((node) => toNodeLine(node, mode, `${indent}  `)),
    `${indent}end`,
  ];
}

function toNodeLine(node: FlowchartNode, mode: FlowchartMode | undefined, indent: string): string {
  const kind = resolveFlowchartNodeKind(node.kind, mode);
  const shape = resolveNodeShape(kind?.shape ?? node.shape);

  return `${indent}${toMermaidId(node.id)}@{ shape: ${shape.mermaidShape}, label: "${toNodeLabel(node)}" }`;
}

/** C4 の要素は「名前／[種類: 技術]／説明」を改行でつないで書く。 */
function toNodeLabel(node: FlowchartNode): string {
  const c4Text = toC4NodeText(node);

  if (c4Text === undefined) {
    return escapeLabel(node.label);
  }

  return escapeLabel(
    [c4Text.name, c4Text.typeLine, c4Text.description].filter((text) => text !== "").join("\n"),
  );
}

function toNodeClassLines(diagram: FlowchartDiagram): readonly string[] {
  const modeKinds = getFlowchartNodeKindsForMode(diagram.mode);

  if (modeKinds.length === 0) {
    return [];
  }

  // 読み込み直すと並び順が変わることがあるので、class の行は ID の順に書く（書き出しを毎回同じにする）。
  const nodeClassLines = sortById(diagram.nodes).flatMap((node) => {
    const kind =
      node.kind === undefined ? undefined : resolveFlowchartNodeKind(node.kind, diagram.mode);

    return kind === undefined ? [] : [{ kind, nodeId: node.id }];
  });
  const nodeKinds = nodeClassLines.map((line) => line.kind);

  return [
    ...toBoundaryClassLines(diagram),
    ...nodeClassLines.map(
      (line) => `  class ${toMermaidId(line.nodeId)} ${line.kind.mermaidClassName}`,
    ),
    ...toClassDefKinds(modeKinds, nodeKinds).map(
      (kind) =>
        `  classDef ${kind.mermaidClassName} fill:${kind.mermaidStyle.fill},stroke:${kind.mermaidStyle.stroke},color:${kind.mermaidStyle.text}`,
    ),
  ];
}

/** classDef を書く種類。モードの種類はすべて書き、ほかの種類は使った分だけを足す。 */
function toClassDefKinds(
  modeKinds: readonly FlowchartNodeKindDefinition[],
  nodeKinds: readonly FlowchartNodeKindDefinition[],
): readonly FlowchartNodeKindDefinition[] {
  return [
    ...new Map([...modeKinds, ...nodeKinds].map((kind) => [kind.mermaidClassName, kind])).values(),
  ];
}

/**
 * C4 のモードでは、書き出したグループの枠の線を、枠が表すものに合わせる
 * （境界は破線、デプロイメントノードは実線、範囲のグループは点線）。
 * デプロイメント図ではデプロイメントノードとグループが混ざるので、枠の種類ごとに class の行を書く。
 * 読み込むときは、c4Group の class でグループを見分ける。
 */
function toBoundaryClassLines(diagram: FlowchartDiagram): readonly string[] {
  const groups = diagram.groups ?? [];
  const groupIds = new Set(groups.map((group) => group.id));
  const outputGroupIds = new Set([
    ...diagram.nodes.flatMap((node) =>
      node.groupId !== undefined && groupIds.has(node.groupId) ? [node.groupId] : [],
    ),
    ...groups.flatMap((group) =>
      group.parentGroupId !== undefined && groupIds.has(group.parentGroupId)
        ? [group.parentGroupId]
        : [],
    ),
  ]);
  const outputGroups = sortById(groups).filter((group) => outputGroupIds.has(group.id));

  return (["boundary", "deployment-node", "group"] as const).flatMap((notation) => {
    const ids = outputGroups
      .filter((group) => getGroupNotation(group, diagram.mode) === notation)
      .map((group) => toMermaidId(group.id));
    const groupClass = c4GroupMermaidClasses[notation];

    return ids.length === 0
      ? []
      : [
          `  class ${ids.join(",")} ${groupClass.className}`,
          `  classDef ${groupClass.className} ${groupClass.style}`,
        ];
  });
}

function sortById<T extends { readonly id: string }>(items: readonly T[]): readonly T[] {
  return items.toSorted((left, right) => left.id.localeCompare(right.id));
}

/** Mermaid に書き出すときの ID。 */
export function toMermaidId(id: string): string {
  return id.replaceAll("-", "_");
}

/**
 * 図にある箱とグループの、Mermaid に書き出すときの ID。新しい ID はこれと重ねない。
 * 書き出すと group-1 と group_1 は同じ ID になり、箱とグループも同じ ID を使えない。
 */
export function toMermaidElementIds(diagram: FlowchartDiagram): readonly string[] {
  return [...diagram.nodes, ...(diagram.groups ?? [])].map((element) => toMermaidId(element.id));
}

function escapeLabel(label: string): string {
  return toLineBreakTags(label.replaceAll("\\", "\\\\").replaceAll('"', '\\"'));
}
