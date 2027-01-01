import { useRef, type MouseEvent, type PointerEvent, type RefObject } from "react";
import { limitCardPlace, readCardPlace, type PlaceInSurface } from "./use-follow-elements";

export const dragThresholdPx = 3;

type Drag = {
  readonly card: HTMLElement;
  readonly place: PlaceInSurface;
  readonly pointerId: number;
  readonly surface: Element;
  readonly x: number;
  readonly y: number;
};

type UseCardDragInput = {
  readonly cardRef: RefObject<HTMLElement | null>;
  readonly isMoved: boolean;
  readonly onMove: (place: PlaceInSurface) => void;
};

export function useCardDrag({ cardRef, isMoved, onMove }: UseCardDragInput) {
  const dragRef = useRef<Drag>(undefined);

  return {
    onLostPointerCapture: () => {
      dragRef.current = undefined;
    },
    onMouseDown: (event: MouseEvent) => {
      // 書きかけの欄からフォーカスを移さない。
      if (canDrag(event, cardRef.current)) event.preventDefault();
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const card = cardRef.current;
      const surface = card?.offsetParent ?? undefined;
      if (card === null || surface === undefined || !event.isPrimary) return;
      if (!canDrag(event, card)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        card,
        place: readCardPlace(card, surface),
        pointerId: event.pointerId,
        surface,
        x: event.clientX,
        y: event.clientY,
      };
    },
    onPointerMove: ({ clientX, clientY, pointerId }: PointerEvent) => {
      const drag = dragRef.current;
      if (drag?.pointerId !== pointerId) return;
      const x = clientX - drag.x;
      const y = clientY - drag.y;
      if (!isMoved && Math.hypot(x, y) < dragThresholdPx) return;
      const wanted = { x: drag.place.x + x, y: drag.place.y + y };
      onMove(limitCardPlace(wanted, drag.card, drag.surface.getBoundingClientRect()));
    },
  };
}

function canDrag({ button, target }: MouseEvent, card: HTMLElement | null): boolean {
  return (
    button === 0 &&
    card !== null &&
    !isPinnedToScreen(card) &&
    target instanceof Element &&
    // 題名の横のメニューは、吹き出しの外に描かれるが、押した知らせは題名まで届く。
    card.contains(target) &&
    target.closest("button") === null
  );
}

function isPinnedToScreen(card: HTMLElement): boolean {
  return getComputedStyle(card).position === "fixed";
}
