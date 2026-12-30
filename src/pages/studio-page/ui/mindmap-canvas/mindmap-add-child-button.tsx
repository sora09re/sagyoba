import { NodeToolbar, Position } from "@xyflow/react";
import { Plus } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";

export function MindmapAddChildButton({
  onAddChild,
  side,
  topicId,
}: {
  readonly onAddChild: () => void;
  readonly side: "left" | "right";
  readonly topicId: string;
}) {
  return (
    <NodeToolbar
      isVisible
      className="nopan"
      nodeId={topicId}
      offset={8}
      position={side === "right" ? Position.Right : Position.Left}
    >
      <button
        aria-label={t("子トピックを追加")}
        className="mindmap-add-child"
        data-prompt-beside={topicId}
        data-prompt-obstacle
        title={t("子トピックを追加")}
        type="button"
        onClick={onAddChild}
      >
        <Plus aria-hidden="true" size={16} strokeWidth={2.5} />
      </button>
    </NodeToolbar>
  );
}
