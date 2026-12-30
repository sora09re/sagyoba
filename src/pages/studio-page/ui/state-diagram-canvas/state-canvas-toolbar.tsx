import { t } from "../../../../shared/lib/i18n";
import { Text } from "@mantine/core";
import {
  AutoLayoutButton,
  CanvasToolbarButton,
  type AutoLayout,
} from "../diagram-canvas/canvas-toolbar-buttons";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { SelectedCount } from "../diagram-canvas/selected-count";
import { ClipboardPaste, Copy, GitBranch, Group, Plus } from "lucide-react";
import {
  ReactFlowImageButtons,
  type LayerImageTarget,
} from "../diagram-canvas/diagram-image-buttons";
import { StateCompositeMoveControls } from "./state-composite-move-controls";
import type { useStateClipboard } from "./use-state-clipboard";
import type { CompositeMove } from "./use-state-selection-actions";

type StateCanvasToolbarProps = {
  readonly autoLayout: AutoLayout;
  readonly clipboard: ReturnType<typeof useStateClipboard>;
  readonly compositeMove: CompositeMove | undefined;
  /** layerRef はキャンバスの section。中の React Flow の層を写す。 */
  readonly image: LayerImageTarget;
  readonly onAddState: () => void;
  readonly onAddTransition: () => void;
  readonly onGroupSelection: () => void;
  readonly selectedCount: number;
};

export function StateCanvasToolbar(props: StateCanvasToolbarProps) {
  const { clipboard, selectedCount } = props;
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={t("状態遷移図操作")}>
      <SelectedCount count={selectedCount} />
      <Text component="output" size="xs" aria-live="polite">
        {clipboard.status}
      </Text>
      <CanvasToolbarButton
        label={t("選択した状態をコピー")}
        disabled={selectedCount === 0}
        onClick={clipboard.copy}
        tooltip={t("選択した状態をコピー（⌘/Ctrl+C）")}
      >
        <Copy size={20} />
      </CanvasToolbarButton>
      {selectedCount > 0 && (
        <CanvasToolbarButton
          label={t("複合状態にする")}
          onClick={props.onGroupSelection}
          tooltip={t("選択した状態を複合状態にする（⌘/Ctrl+G）")}
        >
          <Group size={20} />
        </CanvasToolbarButton>
      )}
      {props.compositeMove !== undefined && (
        <StateCompositeMoveControls move={props.compositeMove} />
      )}
      <CanvasToolbarButton
        label={t("状態を貼り付け")}
        disabled={!clipboard.canPaste}
        loading={clipboard.isPasting}
        onClick={() => void clipboard.paste()}
        tooltip={t("状態を貼り付け（⌘/Ctrl+V）")}
      >
        <ClipboardPaste size={20} />
      </CanvasToolbarButton>
      {/* 操作バーは右端にそろえる。選択で増減するボタンより右に置き、続けて押しても位置が動かないようにする。 */}
      <HistoryButtons />
      <AutoLayoutButton autoLayout={props.autoLayout} />
      <ReactFlowImageButtons {...imageSource} target={props.image} />
      <AddButtons onAddState={props.onAddState} onAddTransition={props.onAddTransition} />
    </div>
  );
}

function AddButtons({
  onAddState,
  onAddTransition,
}: Pick<StateCanvasToolbarProps, "onAddState" | "onAddTransition">) {
  return (
    <>
      <CanvasToolbarButton
        label={t("遷移を追加")}
        onClick={onAddTransition}
        tooltip={t("遷移を追加（選んだ状態から、つなげる状態へ）")}
      >
        <GitBranch size={18} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("状態を追加")}
        variant="filled"
        onClick={onAddState}
        tooltip={t("状態を追加（ダブルクリックでも追加できます）")}
      >
        <Plus size={20} />
      </CanvasToolbarButton>
    </>
  );
}

/** 範囲は状態と遷移のラベルで決め、接続点と複合状態の操作は入れない。 */
const imageSource = {
  excludes: [
    ".state-handle",
    ".state-node-handle",
    ".state-composite-handle",
    ".state-composite-toolbar",
  ],
  items: [".react-flow__node", ".state-transition-label"],
};
