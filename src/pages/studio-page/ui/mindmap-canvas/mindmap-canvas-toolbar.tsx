import { CornerDownRight, ListPlus } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import {
  CanvasToolbarButton,
  DeleteSelectionButton,
} from "../diagram-canvas/canvas-toolbar-buttons";
import {
  ReactFlowImageButtons,
  type LayerImageTarget,
} from "../diagram-canvas/diagram-image-buttons";
import { SelectedCount } from "../diagram-canvas/selected-count";
import { HistoryButtons } from "../pane-chrome/history-buttons";

type MindmapCanvasToolbarProps = {
  readonly image: LayerImageTarget;
  readonly isBlank: boolean;
  readonly onAddChild: () => void;
  /** 何も選んでいなければ undefined。 */
  readonly onAddSibling: (() => void) | undefined;
  readonly onDeleteSelection: (() => void) | undefined;
  readonly selectedCount: number;
};

export function MindmapCanvasToolbar(props: MindmapCanvasToolbarProps) {
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={t("マインドマップ操作")}>
      <SelectedCount count={props.selectedCount} />
      <HistoryButtons />
      <ReactFlowImageButtons {...imageSource} target={props.image} />
      <DeleteSelectionButton onDeleteSelection={props.onDeleteSelection} />
      <CanvasToolbarButton
        disabled={props.onAddSibling === undefined}
        label={t("隣にトピックを追加")}
        tooltip={t("隣にトピックを追加（Enter キー）")}
        onClick={props.onAddSibling}
      >
        <ListPlus size={20} />
      </CanvasToolbarButton>
      {props.isBlank ? (
        <CanvasToolbarButton
          label={t("中心のトピックを追加")}
          variant="filled"
          onClick={props.onAddChild}
        >
          <CornerDownRight size={20} />
        </CanvasToolbarButton>
      ) : (
        <CanvasToolbarButton
          label={t("子のトピックを追加")}
          tooltip={t("子のトピックを追加（Tab キー）")}
          variant="filled"
          onClick={props.onAddChild}
        >
          <CornerDownRight size={20} />
        </CanvasToolbarButton>
      )}
    </div>
  );
}

const imageSource = { excludes: [".mindmap-handle"], items: [".react-flow__node"] };
