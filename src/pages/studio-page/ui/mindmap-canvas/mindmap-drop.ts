import type {
  FlowPoint,
  MindmapPlacement,
  MindmapTopicLayout,
} from "../../../../entities/flowchart";

/** 上下の端から、この割合までが「前」と「後ろ」。 */
const edgeRatio = 0.25;

/** 離す場所。トピックの上でなければ undefined。 */
export function toMindmapDropTarget(
  layouts: readonly MindmapTopicLayout[],
  draggedIds: ReadonlySet<string>,
  point: FlowPoint,
): MindmapPlacement | undefined {
  const target = layouts.find(
    ({ position, size, topic }) =>
      !draggedIds.has(topic.id) &&
      point.x >= position.x &&
      point.x <= position.x + size.width &&
      point.y >= position.y &&
      point.y <= position.y + size.height,
  );
  if (target === undefined) return undefined;
  const { position, side, size, topic } = target;
  const ratio = (point.y - position.y) / size.height;
  if (side !== "root" && ratio < edgeRatio) return { side: "before", topicId: topic.id };
  if (side !== "root" && ratio > 1 - edgeRatio) return { side: "after", topicId: topic.id };
  return { side: "into", topicId: topic.id };
}
