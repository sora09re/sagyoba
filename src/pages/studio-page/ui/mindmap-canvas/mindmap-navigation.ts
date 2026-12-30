import type { MindmapTopicLayout } from "../../../../entities/flowchart";

export type ArrowKey = "ArrowDown" | "ArrowLeft" | "ArrowRight" | "ArrowUp";

/** 矢印の向きにある、隣のトピック。左右は親と子、上下は同じ深さの隣へ移る。 */
export function findNeighbourTopicId(
  layouts: readonly MindmapTopicLayout[],
  topicId: string,
  key: ArrowKey,
): string | undefined {
  const current = layouts.find(({ topic }) => topic.id === topicId);
  if (current === undefined) return undefined;
  if (key === "ArrowDown") return findInColumn(layouts, current, 1);
  if (key === "ArrowUp") return findInColumn(layouts, current, -1);
  const side = key === "ArrowRight" ? "right" : "left";
  if (current.side !== "root" && current.side !== side) return current.parentId;
  return layouts.find((layout) => layout.side === side && layout.parentId === topicId)?.topic.id;
}

function findInColumn(
  layouts: readonly MindmapTopicLayout[],
  current: MindmapTopicLayout,
  step: -1 | 1,
): string | undefined {
  const depth = toDepth(layouts, current);
  const column = layouts.filter(
    (layout) => layout.side === current.side && toDepth(layouts, layout) === depth,
  );
  return column[column.indexOf(current) + step]?.topic.id;
}

function toDepth(layouts: readonly MindmapTopicLayout[], layout: MindmapTopicLayout): number {
  if (layout.side === "root") return 0;
  const parent = layouts.find(({ topic }) => topic.id === layout.parentId);
  return parent === undefined ? 1 : toDepth(layouts, parent) + 1;
}
