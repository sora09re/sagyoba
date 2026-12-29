import { t } from "../../../../shared/lib/i18n";
import {
  AutoLayoutButton,
  CanvasToolbarButton,
  type AutoLayout,
} from "../diagram-canvas/canvas-toolbar-buttons";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { SelectedCount } from "../diagram-canvas/selected-count";
import { GitBranch, Plus } from "lucide-react";
import {
  ReactFlowImageButtons,
  type LayerImageTarget,
} from "../diagram-canvas/diagram-image-buttons";

type ErCanvasToolbarProps = {
  readonly autoLayout: AutoLayout;
  /** layerRef はキャンバスの section。中の React Flow の層を写す。 */
  readonly image: LayerImageTarget;
  readonly onAddEntity: () => void;
  readonly onAddRelationship: () => void;
  readonly selectedCount: number;
};

export function ErCanvasToolbar(props: ErCanvasToolbarProps) {
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={t("ER 図操作")}>
      <SelectedCount count={props.selectedCount} />
      <HistoryButtons />
      <AutoLayoutButton autoLayout={props.autoLayout} />
      <ReactFlowImageButtons {...imageSource} target={props.image} />
      <CanvasToolbarButton
        label={t("関係を追加")}
        onClick={props.onAddRelationship}
        tooltip={t(
          "関係を追加（選んだエンティティから。エンティティの辺の点からドラッグしてもつなげます）",
        )}
      >
        <GitBranch size={18} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("エンティティを追加")}
        variant="filled"
        onClick={props.onAddEntity}
        tooltip={t("エンティティを追加（ダブルクリックでも追加できます）")}
      >
        <Plus size={20} />
      </CanvasToolbarButton>
    </div>
  );
}

/** 範囲はエンティティの箱と関係のラベルで決め、つなぐ点は入れない。 */
const imageSource = {
  excludes: [".class-handle"],
  items: [".react-flow__node", ".class-relation-label", ".er-cardinality-symbol"],
};
