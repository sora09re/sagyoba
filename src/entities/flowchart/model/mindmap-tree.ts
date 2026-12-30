import type { MindmapTopic } from "./types";

export type MindmapEntry = {
  readonly parent: MindmapTopic | undefined;
  readonly topic: MindmapTopic;
};

/** ファイルに書く順（親、子、子の子…）に並べる。 */
export function toMindmapEntries(
  root: MindmapTopic | undefined,
  parent?: MindmapTopic,
): readonly MindmapEntry[] {
  if (root === undefined) return [];
  return [
    { parent, topic: root },
    ...root.children.flatMap((child) => toMindmapEntries(child, root)),
  ];
}

/** 変わらない枝は、同じオブジェクトのまま残す。 */
export function mapMindmapTopics(
  topic: MindmapTopic,
  update: (topic: MindmapTopic) => MindmapTopic,
): MindmapTopic {
  const children = topic.children.map((child) => mapMindmapTopics(child, update));
  const isChanged = children.some((child, index) => child !== topic.children[index]);
  return update(isChanged ? { ...topic, children } : topic);
}

/** ファイルに書けない textId を外す。default の形は ID を別に書けず、label と同じ ID は区別できない。 */
export function dropRedundantTextId(topic: MindmapTopic): MindmapTopic {
  const { textId, ...rest } = topic;
  if (textId === undefined) return topic;
  return textId === topic.label || topic.shape === "default" ? rest : topic;
}
