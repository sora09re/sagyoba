import { isDescendantGroup } from "../model/flowchart-group";
import type { FlowchartDiagram } from "../model/types";
import { findContainingGroupId, type FlowGroupBounds } from "./flow-group-layout";

type Point = { readonly x: number; readonly y: number };

export type FlowGroupDrop = {
  /** 強調する入る先のグループ。undefined は強調しない。 */
  readonly targetGroupId: string | undefined;
  /** 離したときに入るグループ。所属が変わるノードだけを持つ。 */
  readonly nextGroupIdByNodeId: ReadonlyMap<string, string>;
};

export type FlowGroupDropHint = { readonly groupLabel: string };

export const keepGroupsDrop: FlowGroupDrop = {
  nextGroupIdByNodeId: new Map(),
  targetGroupId: undefined,
};

/**
 * ドラッグしたノードを離す位置から、入るグループを決める。
 *
 * - ドラッグでは、グループから外れない。枠がノードを追って広がる。外すのは「グループから外す」ボタンだけ。
 * - どのグループにも入っていないノードは、離した場所のいちばん内側の枠に入る。
 * - グループの中のノードは、そのグループの中にある枠にだけ入る。
 * - 複数のノードをドラッグしてグループの中身をすべて動かしている場合、そのグループは
 *   ノードと一緒に動くものとみなし、入る先の候補から外し、中のノードの所属も変えない。
 */
export function toFlowGroupDrop({
  boundsList,
  diagram,
  draggedNodeIds,
  point,
}: {
  readonly boundsList: readonly FlowGroupBounds[];
  readonly diagram: FlowchartDiagram;
  readonly draggedNodeIds: readonly string[];
  readonly point: Point;
}): FlowGroupDrop {
  const groups = diagram.groups ?? [];
  const carriedGroupIds = findCarriedGroupIds(diagram, draggedNodeIds);
  const enteredGroupId = findContainingGroupId(
    boundsList.filter((bounds) => !carriedGroupIds.has(bounds.groupId)),
    point,
  );
  if (enteredGroupId === undefined) return keepGroupsDrop;
  const draggedNodeIdSet = new Set(draggedNodeIds);
  const enteringNodes = diagram.nodes.filter(
    ({ groupId, id }) =>
      draggedNodeIdSet.has(id) &&
      (groupId === undefined ||
        (!carriedGroupIds.has(groupId) && isDescendantGroup(groups, enteredGroupId, groupId))),
  );

  return enteringNodes.length === 0
    ? keepGroupsDrop
    : {
        nextGroupIdByNodeId: new Map(enteringNodes.map((node) => [node.id, enteredGroupId])),
        targetGroupId: enteredGroupId,
      };
}

/** 離すとグループに入るときだけ、案内の内容を返す。 */
export function toFlowGroupDropHint(
  diagram: FlowchartDiagram,
  { targetGroupId }: FlowGroupDrop,
): FlowGroupDropHint | undefined {
  const target = diagram.groups?.find((group) => group.id === targetGroupId);

  return target === undefined ? undefined : { groupLabel: target.label };
}

export function findCarriedGroupIds(
  diagram: FlowchartDiagram,
  draggedNodeIds: readonly string[],
): ReadonlySet<string> {
  if (draggedNodeIds.length < 2) {
    return new Set();
  }

  const groups = diagram.groups ?? [];
  const draggedNodeIdSet = new Set(draggedNodeIds);

  return new Set(
    groups
      .filter((group) => {
        const nodesInGroup = diagram.nodes.filter(
          (node) =>
            node.groupId !== undefined &&
            (node.groupId === group.id || isDescendantGroup(groups, node.groupId, group.id)),
        );

        return (
          nodesInGroup.length > 0 && nodesInGroup.every((node) => draggedNodeIdSet.has(node.id))
        );
      })
      .map((group) => group.id),
  );
}

/** ドラッグ中のノードの位置を図に当てはめる。枠がノードを追って広がるのを見せるために使う。 */
export function toDragPreviewDiagram(
  diagram: FlowchartDiagram,
  positionByNodeId: ReadonlyMap<string, Point>,
): FlowchartDiagram {
  if (positionByNodeId.size === 0) {
    return diagram;
  }

  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      const position = positionByNodeId.get(node.id);

      return position === undefined ? node : { ...node, position };
    }),
  };
}
