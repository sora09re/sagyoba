import {
  toLayoutId,
  type DiagramFileElements,
  type FileBox,
} from "../../../shared/lib/diagram-file-format";
import { toUpdatedPositions } from "./flowchart-file-merge";
import { placeNewNodes } from "./flowchart-new-node-placement";
import { blankFlowchartTemplate } from "./flowchart-template";
import type { FlowchartEdgeEndpoint } from "./types";
import type { BoxPosition } from "../../../shared/lib/box-geometry";

/** 位置が分かっている箱はその位置に、ほかは空いた場所に置く。1つも分からなければ、読み込んだときの配置を使う。 */
export function placeFileBoxes(
  { boxes, links }: DiagramFileElements,
  currentBoxes: readonly FileBox[],
  code: string,
): ReadonlyMap<string, BoxPosition> {
  const knownPositions = toUpdatedPositions(
    currentBoxes.flatMap((box) =>
      box.position === undefined ? [] : [[toLayoutId(box), box.position] as const],
    ),
    code,
  );
  const movable = boxes.filter((box) => box.position !== undefined);
  const placedIds = new Set(
    movable.filter((box) => knownPositions.has(toLayoutId(box))).map((box) => box.id),
  );
  if (placedIds.size === 0) return new Map();
  const movableIds = new Set(movable.map((box) => box.id));
  const toEndpoint = (id: string): FlowchartEdgeEndpoint => ({
    id,
    type: movableIds.has(id) ? "node" : "group",
  });
  const sizes = new Map(boxes.map((box) => [box.id, box.size ?? { height: 0, width: 0 }]));
  const placed = placeNewNodes(
    {
      ...blankFlowchartTemplate,
      edges: links.map((link, order) => ({
        from: toEndpoint(link.sourceId),
        id: link.id,
        label: "",
        order,
        to: toEndpoint(link.targetId),
        type: "normal-arrow",
      })),
      groups: boxes
        .filter((box) => box.position === undefined)
        .map((box, order) => ({
          id: box.id,
          label: "",
          order,
          parentGroupId: box.parentId,
        })),
      nodes: movable.map((box, order) => ({
        groupId: box.parentId,
        id: box.id,
        label: "",
        order,
        position: knownPositions.get(toLayoutId(box)) ?? { x: 0, y: 0 },
        shape: "process",
      })),
    },
    placedIds,
    (node) => sizes.get(node.id) ?? { height: 0, width: 0 },
  );
  return new Map(placed.nodes.map((node) => [node.id, node.position]));
}
