import { hasGroup } from "./flowchart-group";
import type { FlowchartDiagram, FlowchartGroup } from "../studio-file/types";
import { byOrder } from "../../../../shared/lib/diagram-core";
/**
 * 選んだノードをまとめて1つのグループへ移す。groupId を省くとどのグループにも入れない。
 * ノードの位置は変えない。グループの枠は中のノードから計算するため、移した先の枠がノードまで広がる。
 */
export function moveNodesToGroup(
  diagram: FlowchartDiagram,
  input: { readonly groupId?: string; readonly nodeIds: readonly string[] },
): FlowchartDiagram {
  if (input.groupId !== undefined && !hasGroup(diagram, input.groupId)) {
    return diagram;
  }

  const nodeIdSet = new Set(input.nodeIds);

  if (!diagram.nodes.some((node) => nodeIdSet.has(node.id) && node.groupId !== input.groupId)) {
    return diagram;
  }

  return {
    ...diagram,
    nodes: diagram.nodes.map((node) =>
      nodeIdSet.has(node.id) ? { ...node, groupId: input.groupId } : node,
    ),
  };
}

/**
 * 選んだノードを、いま入っているグループから1つ上の階層（親グループかルート）へ出す。
 * どのグループにも入っていないノードはそのままにする。
 */
export function removeNodesFromGroup(
  diagram: FlowchartDiagram,
  input: { readonly nodeIds: readonly string[] },
): FlowchartDiagram {
  const groups = diagram.groups ?? [];
  const nodeIdSet = new Set(input.nodeIds);

  if (!diagram.nodes.some((node) => nodeIdSet.has(node.id) && node.groupId !== undefined)) {
    return diagram;
  }

  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      if (!nodeIdSet.has(node.id) || node.groupId === undefined) {
        return node;
      }

      const parentGroupId = groups.find((group) => group.id === node.groupId)?.parentGroupId;

      return { ...node, groupId: parentGroupId };
    }),
  };
}

export type FlowchartGroupTreeItem = {
  readonly depth: number;
  readonly group: FlowchartGroup;
};

/** グループを入れ子の順（親の直後に子）に並べ、階層の深さを添える。 */
export function toGroupTreeItems(groups: readonly FlowchartGroup[]): FlowchartGroupTreeItem[] {
  const groupIdSet = new Set(groups.map((group) => group.id));
  const sortedGroups = groups.toSorted(byOrder);
  const items: FlowchartGroupTreeItem[] = [];
  const visitedGroupIds = new Set<string>();
  const visit = (parentGroupId: string | undefined, depth: number) => {
    for (const group of sortedGroups) {
      const groupParentId =
        group.parentGroupId !== undefined && groupIdSet.has(group.parentGroupId)
          ? group.parentGroupId
          : undefined;

      if (groupParentId !== parentGroupId || visitedGroupIds.has(group.id)) {
        continue;
      }

      visitedGroupIds.add(group.id);
      items.push({ depth, group });
      visit(group.id, depth + 1);
    }
  };

  visit(undefined, 0);

  return items;
}
