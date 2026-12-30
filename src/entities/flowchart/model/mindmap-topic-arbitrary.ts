import {
  array as arrayOf,
  constant,
  constantFrom,
  oneof,
  record,
  string,
  type Arbitrary,
} from "fast-check";
import { mindmapTopicShapes } from "./mindmap-mermaid";
import { dropRedundantTextId, mapMindmapTopics } from "./mindmap-tree";
import type { MindmapModel, MindmapTopic } from "./types";

const labelParts = [
  "買い物",
  "Weekly Plan",
  "mindmap",
  "style:",
  "classDef a:",
  "C4Container",
  "&lt;",
  "&amp",
  "#35;",
  "%%",
  "%%{init: {}}%%",
  "%% sagyoba-layout: right",
  ":::",
  "::icon(x)",
  "<T>",
  "<br/>",
  "-)",
  "(-",
  "`",
  "\\n",
  "**",
  " ",
  "\n",
  ...`()[]{}#;"'<>&=%:|/@$~-_.1`.split(""),
];

const mindmapLabelArbitrary: Arbitrary<string> = oneof(
  arrayOf(constantFrom(...labelParts), { maxLength: 6, minLength: 1 }).map((parts) =>
    parts.join(""),
  ),
  string({ maxLength: 12, minLength: 1 }),
)
  .map((label) => label.trim())
  .filter((label) => label !== "");

function toTopicArbitrary(depth: number): Arbitrary<MindmapTopic> {
  return record(
    {
      children: depth === 0 ? constant([]) : arrayOf(toTopicArbitrary(depth - 1), { maxLength: 4 }),
      className: constantFrom("urgent", "urgent large"),
      icon: constantFrom("fa fa-book", "mdi:home"),
      id: constant(""),
      label: mindmapLabelArbitrary,
      shape: constantFrom(...mindmapTopicShapes),
      textId: mindmapLabelArbitrary,
    },
    { requiredKeys: ["children", "id", "label", "shape"] },
  ).map((topic) => dropRedundantTextId(topic));
}

const mindmapRootArbitrary: Arbitrary<MindmapTopic> = toTopicArbitrary(3).map((root) => {
  let count = 0;
  return mapMindmapTopics(root, (topic) => {
    count += 1;
    return { ...topic, id: `topic_${count}` };
  });
});

export const mindmapModelArbitrary: Arbitrary<MindmapModel & { readonly root: MindmapTopic }> =
  record(
    { arrangement: constant("right"), root: mindmapRootArbitrary },
    { requiredKeys: ["root"] },
  );
