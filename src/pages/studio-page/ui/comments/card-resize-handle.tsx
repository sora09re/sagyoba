import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { t } from "@/shared/lib/i18n";
import { defaultCardWidth, limitCardHeight, limitCardWidth, storeCardWidth } from "./card-width";
import { dragThresholdPx } from "./use-card-drag";
import type { CardLayout } from "./use-card-props";
import { readCardPlace, type PlaceInSurface } from "./use-follow-elements";
import "./comment-card-resize.css";

const keyStep = 20;
const keyChanges: Partial<Record<string, PlaceInSurface>> = {
  ArrowDown: { x: 0, y: keyStep },
  ArrowLeft: { x: -keyStep, y: 0 },
  ArrowRight: { x: keyStep, y: 0 },
  ArrowUp: { x: 0, y: -keyStep },
};

type CardResizeHandleProps = {
  readonly cardRef: RefObject<HTMLElement | null>;
  readonly layout: CardLayout | undefined;
  readonly onArrange: (layout: CardLayout) => void;
  readonly onResizeWidth: (width: number) => void;
};

type CardBox = {
  readonly height: number;
  readonly place: PlaceInSurface;
  readonly surface: Element;
  readonly width: number;
};

type Drag = { readonly box: CardBox; readonly x: number; readonly y: number };

export function CardResizeHandle({
  cardRef,
  layout,
  onArrange,
  onResizeWidth,
}: CardResizeHandleProps) {
  const dragRef = useRef<Drag>(undefined);

  const resizeFromTopLeft = (
    { height, place, surface, width: from }: CardBox,
    change: PlaceInSurface,
  ) => {
    const width = limitCardWidth(from + change.x, surface.clientWidth);
    onResizeWidth(width);
    onArrange({ chosenHeight: limitCardHeight(height + change.y), place });
    return width;
  };
  const drag = ({ clientX, clientY }: PointerEvent): number | undefined => {
    const start = dragRef.current;
    if (start === undefined) return undefined;
    const change = { x: clientX - start.x, y: clientY - start.y };
    const isOnlyPressed =
      layout?.chosenHeight === undefined && Math.hypot(change.x, change.y) < dragThresholdPx;
    return isOnlyPressed ? undefined : resizeFromTopLeft(start.box, change);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    const change = keyChanges[event.key];
    const box = readCardBox(cardRef.current);
    if (change === undefined || box === undefined) return;
    event.preventDefault();
    storeCardWidth(resizeFromTopLeft(box, change));
  };

  return (
    <button
      aria-label={t("コメントの大きさを変える")}
      className="comment-card-resize"
      title={t("引くと幅と高さが変わります。ダブルクリックで元の大きさに戻ります。")}
      type="button"
      onDoubleClick={() => {
        onResizeWidth(defaultCardWidth);
        storeCardWidth(defaultCardWidth);
        if (layout !== undefined) onArrange({ ...layout, chosenHeight: undefined });
      }}
      onKeyDown={handleKeyDown}
      onLostPointerCapture={() => {
        dragRef.current = undefined;
      }}
      onMouseDown={(event) => {
        // 書きかけの欄からフォーカスを移さず、文も選ばない。
        event.preventDefault();
      }}
      onPointerDown={(event) => {
        const box = readCardBox(cardRef.current);
        if (event.button !== 0 || !event.isPrimary || box === undefined) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { box, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        drag(event);
      }}
      onPointerUp={(event) => {
        const width = drag(event);
        if (width !== undefined) storeCardWidth(width);
      }}
    />
  );
}

function readCardBox(card: HTMLElement | null): CardBox | undefined {
  const surface = card?.offsetParent ?? undefined;
  if (card === null || surface === undefined) return undefined;
  return {
    height: card.offsetHeight,
    place: readCardPlace(card, surface),
    surface,
    width: card.offsetWidth,
  };
}
