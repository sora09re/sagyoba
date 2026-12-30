import { t } from "../../../../shared/lib/i18n";
import { Text } from "@mantine/core";
import {
  AutoLayoutButton,
  CanvasToolbarButton,
  DeleteSelectionButton,
  type AutoLayout,
} from "../diagram-canvas/canvas-toolbar-buttons";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { SelectedCount } from "../diagram-canvas/selected-count";
import { ClipboardPaste, Copy, Group, Plus } from "lucide-react";

import {
  DiagramImageButtons,
  type LayerImageTarget,
} from "../diagram-canvas/diagram-image-buttons";
import { toFlowchartImageSource } from "./flowchart-image-source";
import { NodeGroupMoveControls } from "./node-group-move-controls";
import type { useCanvasClipboard } from "./use-canvas-clipboard";
import type { NodeGroupMove } from "./use-canvas-groups";

type CanvasToolbarProps = {
  readonly autoLayout: AutoLayout;
  readonly canDeleteSelection: boolean;
  readonly canGroupSelection: boolean;
  readonly clipboard: ReturnType<typeof useCanvasClipboard>;
  /** layerRef はキャンバスの section。中の React Flow の層と凡例を写す。 */
  readonly image: LayerImageTarget;
  readonly nodeGroupMove: NodeGroupMove | undefined;
  readonly onAddNode: () => void;
  readonly onDeleteSelection: () => void;
  readonly onGroupSelection: () => void;
};

export function CanvasToolbar({
  autoLayout,
  canDeleteSelection,
  canGroupSelection,
  clipboard,
  image,
  nodeGroupMove,
  onAddNode,
  onDeleteSelection,
  onGroupSelection,
}: CanvasToolbarProps) {
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={t("フローチャート操作")}>
      <SelectedCount count={clipboard.selectedCount} />
      <Text component="output" size="xs" aria-live="polite">
        {clipboard.status}
      </Text>
      <CanvasToolbarButton
        label={t("選択ノードをコピー")}
        disabled={clipboard.selectedCount === 0}
        onClick={clipboard.copy}
        tooltip={t("選択ノードをコピー（⌘/Ctrl+C）")}
      >
        <Copy size={20} />
      </CanvasToolbarButton>
      {canGroupSelection && (
        <CanvasToolbarButton
          label={t("グループにする")}
          onClick={onGroupSelection}
          tooltip={t("選択ノードをグループにする（⌘/Ctrl+G）")}
        >
          <Group size={20} />
        </CanvasToolbarButton>
      )}
      {nodeGroupMove !== undefined && <NodeGroupMoveControls move={nodeGroupMove} />}
      <CanvasToolbarButton
        label={t("ノードを貼り付け")}
        disabled={!clipboard.canPaste}
        loading={clipboard.isPasting}
        onClick={() => void clipboard.paste()}
        tooltip={t("ノードを貼り付け（⌘/Ctrl+V）")}
      >
        <ClipboardPaste size={20} />
      </CanvasToolbarButton>
      <DeleteSelectionButton
        onDeleteSelection={canDeleteSelection ? onDeleteSelection : undefined}
      />
      {/* 操作バーは右端にそろえる。選択で増減するボタンより右に置き、続けて押しても位置が動かないようにする。 */}
      <HistoryButtons />
      <AutoLayoutButton autoLayout={autoLayout} />
      <DiagramImageButtons
        resolveSource={() => toFlowchartImageSource(image.layerRef.current)}
        title={image.title}
        onBeforeCapture={image.onBeforeCapture}
      />
      <CanvasToolbarButton label={t("ノードを追加")} variant="filled" onClick={onAddNode}>
        <Plus size={20} />
      </CanvasToolbarButton>
    </div>
  );
}
