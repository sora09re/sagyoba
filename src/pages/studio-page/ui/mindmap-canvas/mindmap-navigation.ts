import type { MindmapTopicLayout } from "../../../../entities/flowchart";

export type ArrowKey = "ArrowDown" | "ArrowLeft" | "ArrowRight" | "ArrowUp";

export function findNeighbourTopicId(
  layouts: readonly MindmapTopicLayout[],
  topicId: string,
  key: ArrowKey,
): string | undefined {
  const current = layouts.find(({ topic }) => topic.id === topicId);
  if (current === undefined) return undefined;
  if (key === "ArrowDown") return findInColumn(layouts, current, 1);
  if (key === "ArrowUp") return findInColumn(layouts, current, -1);
  if (key === "ArrowLeft") return current.branch?.parentId;
  return current.topic.children[0]?.id;
}

function findInColumn(
  layouts: readonly MindmapTopicLayout[],
  current: MindmapTopicLayout,
  step: -1 | 1,
): string | undefined {
  const column = layouts.filter(({ depth }) => depth === current.depth);
  return column[column.indexOf(current) + step]?.topic.id;
}
