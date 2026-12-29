import { t } from "../../../shared/lib/i18n";
import { defaultMenuWidth, limitMenuWidth, storeMenuWidth } from "../model/studio-tools/menu-width";
import { EdgeResizeHandle } from "../../../shared/ui/edge-resize-handle";

type MenuResizeHandleProps = {
  /** 引いているあいだは isDragging が true になる。 */
  readonly onResize: (width: number, isDragging: boolean) => void;
  readonly width: number;
};

const limit = (width: number) => limitMenuWidth(width, window.innerWidth);

/** メニューの右の端。左右に引くと幅が変わり、ダブルクリックで元の幅に戻る。 */
export function MenuResizeHandle({ onResize, width }: MenuResizeHandleProps) {
  const finish = (next: number) => {
    onResize(next, false);
    storeMenuWidth(next);
  };

  return (
    <EdgeResizeHandle
      className="edge-resize menu-resize"
      label={t("メニューの幅を変える")}
      limit={limit}
      // 狭い画面では、覚えている幅より細く出ている。
      readWidth={() => limit(width)}
      onDragEnd={() => {
        onResize(width, false);
      }}
      onReset={() => {
        finish(limit(defaultMenuWidth));
      }}
      onResize={(next) => {
        onResize(next, true);
      }}
      onStore={finish}
    />
  );
}
