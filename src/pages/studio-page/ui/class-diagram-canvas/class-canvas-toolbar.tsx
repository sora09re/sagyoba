import { t } from "../../../../shared/lib/i18n";
import {
  AutoLayoutButton,
  CanvasToolbarButton,
  DeleteSelectionButton,
  type AutoLayout,
} from "../diagram-canvas/canvas-toolbar-buttons";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { SelectedCount } from "../diagram-canvas/selected-count";
import { BoxSelect, GitBranch, Plus, StickyNote } from "lucide-react";
import {
  ReactFlowImageButtons,
  type LayerImageTarget,
} from "../diagram-canvas/diagram-image-buttons";

type ClassCanvasToolbarProps = {
  readonly autoLayout: AutoLayout;
  /** layerRef はキャンバスの section。中の React Flow の層を写す。 */
  readonly image: LayerImageTarget;
  readonly onAddClass: () => void;
  readonly onAddNote: () => void;
  readonly onAddRelation: () => void;
  /** 選んだものを消す。何も選んでいなければ undefined。 */
  readonly onDeleteSelection: (() => void) | undefined;
  /** 選んだクラスを枠で囲む。クラスを選んでいなければ undefined。 */
  readonly onWrap: (() => void) | undefined;
  readonly selectedCount: number;
};

export function ClassCanvasToolbar(props: ClassCanvasToolbarProps) {
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={t("クラス図操作")}>
      <SelectedCount count={props.selectedCount} />
      <DeleteSelectionButton onDeleteSelection={props.onDeleteSelection} />
      <HistoryButtons />
      <AutoLayoutButton autoLayout={props.autoLayout} />
      <ReactFlowImageButtons {...imageSource} target={props.image} />
      <CanvasToolbarButton
        label={t("枠で囲む")}
        data-disabled={props.onWrap === undefined || undefined}
        onClick={props.onWrap}
        tooltip={
          props.onWrap === undefined
            ? t("クラスを選んでから使えます（Shift・⌘ クリックで複数選べます）")
            : t("選んだクラスを枠で囲む")
        }
      >
        <BoxSelect size={20} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("付箋を追加")}
        onClick={props.onAddNote}
        tooltip={t("付箋を追加（クラスを選んでいれば、そのクラスに付けます）")}
      >
        <StickyNote size={20} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("関係を追加")}
        onClick={props.onAddRelation}
        tooltip={t("関係を追加（選んだクラスから。クラスの辺の点からドラッグしてもつなげます）")}
      >
        <GitBranch size={18} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("クラスを追加")}
        variant="filled"
        onClick={props.onAddClass}
        tooltip={t("クラスを追加（ダブルクリックでも追加できます）")}
      >
        <Plus size={20} />
      </CanvasToolbarButton>
    </div>
  );
}

/** 範囲はクラスの箱と関係のラベルで決め、つなぐ点は入れない。 */
const imageSource = {
  excludes: [".class-handle"],
  items: [
    ".react-flow__node",
    ".class-namespace-label",
    ".class-relation-label",
    ".class-relation-cardinality",
  ],
};
