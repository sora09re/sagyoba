import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Tooltip } from "@mantine/core";
import { HistoryButtons } from "../common/history-buttons";
import { SelectedCount } from "../common/selected-count";
import { BoxSelect, GitBranch, LayoutGrid, Plus, StickyNote } from "lucide-react";
import { DiagramImageButtons, type LayerImageTarget } from "../common/diagram-image-buttons";
import { toReactFlowImageSource } from "../common/diagram-image-export";

type ClassCanvasToolbarProps = {
  readonly autoLayout: { readonly arrange: () => void; readonly busy: boolean };
  /** layerRef はキャンバスの section。中の React Flow の層を写す。 */
  readonly image: LayerImageTarget;
  readonly onAddClass: () => void;
  readonly onAddNote: () => void;
  readonly onAddRelation: () => void;
  /** 選んだクラスを枠で囲む。クラスを選んでいなければ undefined。 */
  readonly onWrap: (() => void) | undefined;
  readonly selectedCount: number;
};

export function ClassCanvasToolbar(props: ClassCanvasToolbarProps) {
  return (
    <div className="state-canvas-toolbar" role="toolbar" aria-label={t("クラス図操作")}>
      <SelectedCount count={props.selectedCount} />
      <HistoryButtons />
      <Tooltip label={t("自動整列")}>
        <ActionIcon
          aria-label={t("自動整列")}
          loading={props.autoLayout.busy}
          size="xl"
          variant="default"
          onClick={props.autoLayout.arrange}
        >
          <LayoutGrid size={20} />
        </ActionIcon>
      </Tooltip>
      <DiagramImageButtons
        resolveSource={() => toClassImageSource(props.image.layerRef.current)}
        title={props.image.title}
        onBeforeCapture={props.image.onBeforeCapture}
      />
      <Tooltip
        label={
          props.onWrap === undefined
            ? t("クラスを選んでから使えます（Shift・⌘ クリックで複数選べます）")
            : t("選んだクラスを枠で囲む")
        }
      >
        <ActionIcon
          aria-label={t("枠で囲む")}
          data-disabled={props.onWrap === undefined || undefined}
          size="xl"
          variant="default"
          onClick={props.onWrap}
        >
          <BoxSelect size={20} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("付箋を追加（クラスを選んでいれば、そのクラスに付けます）")}>
        <ActionIcon
          aria-label={t("付箋を追加")}
          size="xl"
          variant="default"
          onClick={props.onAddNote}
        >
          <StickyNote size={20} />
        </ActionIcon>
      </Tooltip>
      <Tooltip
        label={t("関係を追加（選んだクラスから。クラスの辺の点からドラッグしてもつなげます）")}
      >
        <ActionIcon
          aria-label={t("関係を追加")}
          size="xl"
          variant="default"
          onClick={props.onAddRelation}
        >
          <GitBranch size={18} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("クラスを追加（ダブルクリックでも追加できます）")}>
        <ActionIcon
          aria-label={t("クラスを追加")}
          size="xl"
          variant="filled"
          onClick={props.onAddClass}
        >
          <Plus size={20} />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

/** 範囲はクラスの箱と関係のラベルで決め、つなぐ点は入れない。 */
function toClassImageSource(canvas: HTMLElement | null) {
  return toReactFlowImageSource(canvas, {
    excludes: [".class-handle"],
    items: [
      ".react-flow__node",
      ".class-namespace-label",
      ".class-relation-label",
      ".class-relation-cardinality",
    ],
  });
}
