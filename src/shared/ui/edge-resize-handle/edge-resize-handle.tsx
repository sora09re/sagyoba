import { useRef, type PointerEvent } from "react";
import { t } from "../../lib/i18n";

const keyStep = 20;

type EdgeResizeHandleProps = {
  readonly className: string;
  readonly label: string;
  /** 幅を、選べる範囲に収める。 */
  readonly limit: (width: number) => number;
  readonly onDragEnd?: () => void;
  readonly onReset: () => void;
  /** 引いているあいだの幅。 */
  readonly onResize: (width: number) => void;
  /** 決まった幅。 */
  readonly onStore: (width: number) => void;
  /** 今、画面に出ている幅。 */
  readonly readWidth: () => number;
};

/** 左にあるものの右の端。左右に引くか矢印キーで幅が変わり、ダブルクリックで元の幅に戻る。 */
export function EdgeResizeHandle({
  className,
  label,
  limit,
  onDragEnd,
  onReset,
  onResize,
  onStore,
  readWidth,
}: EdgeResizeHandleProps) {
  const dragRef = useRef<{ readonly width: number; readonly x: number }>(undefined);
  const toDragged = ({ clientX }: PointerEvent) => {
    const start = dragRef.current;
    return start && limit(start.width + clientX - start.x);
  };

  return (
    <button
      aria-label={label}
      className={className}
      title={t("左右に引くと幅が変わります。ダブルクリックで元の幅に戻ります。")}
      type="button"
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -keyStep, ArrowRight: keyStep }[event.key];
        if (step === undefined) return;
        event.preventDefault();
        // 選んでいる図の箱まで動かさない。
        event.stopPropagation();
        onStore(limit(readWidth() + step));
      }}
      onLostPointerCapture={() => {
        dragRef.current = undefined;
        onDragEnd?.();
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { width: readWidth(), x: event.clientX };
      }}
      onPointerMove={(event) => {
        const next = toDragged(event);
        if (next !== undefined) onResize(next);
      }}
      onPointerUp={(event) => {
        const next = toDragged(event);
        dragRef.current = undefined;
        if (next !== undefined) onStore(next);
      }}
    />
  );
}
