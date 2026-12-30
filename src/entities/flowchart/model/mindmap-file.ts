import { toMatchedId, type DiagramFileFormat } from "./diagram-file-format";
import { toMindmapTopicLines } from "./mindmap-mermaid";
import { mapMindmapTopics, toMindmapEntries, type MindmapEntry } from "./mindmap-tree";
import type { MindmapDiagram } from "./types";

export const mindmapFileFormat: DiagramFileFormat<MindmapDiagram> = {
  rebuild: ({ boxes, imported }) => {
    const { root } = imported.mindmapModel;
    if (root === undefined) return imported;
    return {
      ...imported,
      mindmapModel: {
        root: mapMindmapTopics(root, (topic) => ({ ...topic, id: toMatchedId(topic.id, boxes) })),
      },
    };
  },
  toBoxes: ({ mindmapModel }) => {
    const entries = toMindmapEntries(mindmapModel.root);
    const names = toTopicNames(entries);
    return entries.map(({ parent, topic }) => ({
      group: names.get(topic.id) ?? topic.label,
      id: topic.id,
      label: topic.label,
      text: [names.get(parent?.id ?? "") ?? "", ...toMindmapTopicLines(topic)].join("\n"),
    }));
  },
  toLinks: () => [],
  withPositions: (diagram) => diagram,
};

/** コメントで指す名前。同じ名前は、ファイルに出てくる順に `名前:2`、`名前:3` … とする。 */
function toTopicNames(entries: readonly MindmapEntry[]): ReadonlyMap<string, string> {
  const used = new Set<string>();
  return new Map(
    entries.map(({ topic }) => {
      const name = (topic.textId ?? topic.label).replaceAll("\n", " ");
      let uniqueName = name;
      for (let index = 2; used.has(uniqueName); index += 1) uniqueName = `${name}:${index}`;
      used.add(uniqueName);
      return [topic.id, uniqueName] as const;
    }),
  );
}
