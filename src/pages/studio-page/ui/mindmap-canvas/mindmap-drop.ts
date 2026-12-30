import type {
  FlowPoint,
  MindmapPlacement,
  MindmapTopicLayout,
} from "../../../../entities/flowchart";

const edgeRatio = 0.25;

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
  const { branch, position, size, topic } = target;
  const ratio = (point.y - position.y) / size.height;
  if (branch !== undefined && ratio < edgeRatio) return { side: "before", topicId: topic.id };
  if (branch !== undefined && ratio > 1 - edgeRatio) return { side: "after", topicId: topic.id };
  return { side: "into", topicId: topic.id };
}
