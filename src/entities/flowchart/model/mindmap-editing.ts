import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "./diagram-element-id";
import { dropRedundantTextId, mapMindmapTopics, toMindmapEntries } from "./mindmap-tree";
import type { MindmapDiagram, MindmapTopic } from "./types";

export const defaultMindmapTopicLabel = t("新しいトピック");

export type MindmapPlacement = {
  readonly side: "after" | "before" | "into";
  readonly topicId: string;
};

export function addMindmapTopic(
  diagram: MindmapDiagram,
  placement?: MindmapPlacement,
): MindmapDiagram {
  const { root } = diagram.mindmapModel;
  const topic: MindmapTopic = {
    id: createAvailableId(
      "topic",
      toMindmapEntries(root).map((entry) => entry.topic.id),
    ),
    label: defaultMindmapTopicLabel,
    shape: "default",
    children: [],
  };
  if (root === undefined) return withRoot(diagram, { ...topic, shape: "rounded" });
  const isInside = placement === undefined || placement.topicId === root.id;
  return withRoot(
    diagram,
    insertTopics(root, [topic], isInside ? { side: "into", topicId: root.id } : placement),
  );
}

export function updateMindmapTopic(
  diagram: MindmapDiagram,
  {
    topicId,
    ...input
  }: { readonly topicId: string } & Partial<Pick<MindmapTopic, "label" | "shape">>,
): MindmapDiagram {
  const { root } = diagram.mindmapModel;
  if (root === undefined) return diagram;
  return withRoot(
    diagram,
    mapMindmapTopics(root, (topic) => {
      if (topic.id !== topicId) return topic;
      const label = normalizeLabel(input.label) ?? topic.label;
      const shape = input.shape ?? topic.shape;
      return label === topic.label && shape === topic.shape
        ? topic
        : dropRedundantTextId({ ...topic, label, shape });
    }),
  );
}

function normalizeLabel(label = ""): string | undefined {
  const text = label.trim();
  return text === "" ? undefined : text;
}

export function removeMindmapTopics(
  diagram: MindmapDiagram,
  topicIds: readonly string[],
): MindmapDiagram {
  const { root } = diagram.mindmapModel;
  return root === undefined ? diagram : withRoot(diagram, removeTopics(root, new Set(topicIds)));
}

export function moveMindmapTopics(
  diagram: MindmapDiagram,
  {
    placement,
    topicIds,
  }: { readonly placement: MindmapPlacement; readonly topicIds: readonly string[] },
): MindmapDiagram {
  const { root } = diagram.mindmapModel;
  if (root === undefined || !canPlaceTopics(root, topicIds, placement)) return diagram;
  const moved = toTopTopics(root, new Set(topicIds));
  const nextRoot = insertTopics(removeTopics(root, new Set(topicIds)), moved, placement);
  return isSameStructure(root, nextRoot) ? diagram : withRoot(diagram, nextRoot);
}

function canPlaceTopics(
  root: MindmapTopic,
  topicIds: readonly string[],
  { side, topicId }: MindmapPlacement,
): boolean {
  return (
    !topicIds.includes(root.id) &&
    (side === "into" || topicId !== root.id) &&
    toMindmapEntries(root).some(({ topic }) => topic.id === topicId) &&
    !toMindmapBranchIds(root, topicIds).has(topicId)
  );
}

export function toMindmapBranchIds(
  root: MindmapTopic | undefined,
  topicIds: readonly string[],
): ReadonlySet<string> {
  const ids = new Set(topicIds);
  for (const { parent, topic } of toMindmapEntries(root)) {
    if (parent !== undefined && ids.has(parent.id)) ids.add(topic.id);
  }
  return ids;
}

function toTopTopics(topic: MindmapTopic, ids: ReadonlySet<string>): readonly MindmapTopic[] {
  return ids.has(topic.id) ? [topic] : topic.children.flatMap((child) => toTopTopics(child, ids));
}

function removeTopics(root: MindmapTopic, ids: ReadonlySet<string>): MindmapTopic {
  return mapMindmapTopics(root, (topic) =>
    topic.children.some((child) => ids.has(child.id))
      ? { ...topic, children: topic.children.filter((child) => !ids.has(child.id)) }
      : topic,
  );
}

function insertTopics(
  root: MindmapTopic,
  topics: readonly MindmapTopic[],
  { side, topicId }: MindmapPlacement,
): MindmapTopic {
  return mapMindmapTopics(root, (topic) => {
    if (side === "into") {
      return topic.id === topicId ? { ...topic, children: [...topic.children, ...topics] } : topic;
    }
    const index = topic.children.findIndex((child) => child.id === topicId);
    if (index === -1) return topic;
    return {
      ...topic,
      children: topic.children.toSpliced(side === "after" ? index + 1 : index, 0, ...topics),
    };
  });
}

function isSameStructure(left: MindmapTopic, right: MindmapTopic): boolean {
  return toStructureKey(left) === toStructureKey(right);
}

function toStructureKey(root: MindmapTopic): string {
  return JSON.stringify(toMindmapEntries(root).map(({ parent, topic }) => [parent?.id, topic.id]));
}

function withRoot(diagram: MindmapDiagram, root: MindmapTopic): MindmapDiagram {
  const { mindmapModel } = diagram;
  return root === mindmapModel.root
    ? diagram
    : { ...diagram, mindmapModel: { ...mindmapModel, root } };
}
