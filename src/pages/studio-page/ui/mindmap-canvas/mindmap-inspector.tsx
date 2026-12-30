import { Select, Stack } from "@mantine/core";
import {
  mindmapTopicShapes,
  removeMindmapTopics,
  toMindmapEntries,
  updateMindmapTopic,
  type MindmapTopicShape,
} from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { CommitTextarea } from "../../../../shared/ui/commit-input";
import { ElementHeading } from "../element-heading";
import type { MindmapCanvasProps } from "./mindmap-canvas-types";

const shapeLabels = {
  bang: t("ギザギザ"),
  circle: t("丸"),
  cloud: t("雲"),
  default: t("下線"),
  hexagon: t("六角形"),
  rounded: t("角丸"),
  square: t("四角"),
} as const satisfies Record<MindmapTopicShape, string>;

/** 選んだトピックの欄。 */
export function MindmapInspector({
  diagram,
  onClearSelection,
  onEdit,
  selection,
}: Omit<MindmapCanvasProps, "onSelect">) {
  const entry = toMindmapEntries(diagram.mindmapModel.root).find(
    ({ topic }) => topic.id === selection?.id,
  );
  if (entry === undefined) return false;
  const { parent, topic } = entry;
  const change = (input: Omit<Parameters<typeof updateMindmapTopic>[1], "topicId">) => {
    void onEdit((current) => updateMindmapTopic(current, { ...input, topicId: topic.id }));
  };

  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        isRemoveDisabled={parent === undefined}
        title={t("トピック")}
        onRemove={() => {
          onClearSelection();
          void onEdit((current) => removeMindmapTopics(current, [topic.id]));
        }}
      />
      <CommitTextarea
        label={t("ラベル")}
        syncKey={`${topic.id}-label`}
        value={topic.label}
        onCommit={(label) => {
          change({ label });
        }}
      />
      <Select
        allowDeselect={false}
        data={mindmapTopicShapes.map((shape) => ({ label: shapeLabels[shape], value: shape }))}
        label={t("形")}
        value={topic.shape}
        onChange={(value) => {
          const shape = mindmapTopicShapes.find((item) => item === value);
          if (shape !== undefined) change({ shape });
        }}
      />
    </Stack>
  );
}
