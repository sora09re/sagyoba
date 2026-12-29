import { Maximize, Minus, Plus } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import type { useSequenceZoom } from "./use-sequence-zoom";
import { maxSequenceZoom, minSequenceZoom } from "./sequence-zoom-geometry";

const step = 1.2;

/** 左下に置く、拡大・縮小・全体表示のボタン。ほかの図の React Flow のボタンと同じ形にする。 */
export function SequenceZoomControls({
  fit,
  zoom,
  zoomAt,
}: Pick<ReturnType<typeof useSequenceZoom>, "fit" | "zoom" | "zoomAt">) {
  return (
    <div aria-label={t("表示の大きさ")} className="sequence-zoom-controls" role="toolbar">
      <button
        aria-label={t("拡大")}
        disabled={zoom >= maxSequenceZoom}
        title={t("拡大")}
        type="button"
        onClick={() => {
          zoomAt(zoom * step);
        }}
      >
        <Plus size={16} />
      </button>
      <button
        aria-label={t("縮小")}
        disabled={zoom <= minSequenceZoom}
        title={t("縮小")}
        type="button"
        onClick={() => {
          zoomAt(zoom / step);
        }}
      >
        <Minus size={16} />
      </button>
      <button aria-label={t("全体を表示")} title={t("全体を表示")} type="button" onClick={fit}>
        <Maximize size={14} />
      </button>
      <button
        aria-label={t("原寸に戻す（今は{0}%）", Math.round(zoom * 100))}
        className="sequence-zoom-percent"
        title={t("原寸に戻す（今は{0}%）", Math.round(zoom * 100))}
        type="button"
        onClick={() => {
          zoomAt(1);
        }}
      >
        {Math.round(zoom * 100)}%
      </button>
    </div>
  );
}
