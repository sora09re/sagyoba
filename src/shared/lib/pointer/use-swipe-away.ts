import { useRef, type PointerEvent } from "react";

type Swipe = { readonly startedAt: number; readonly x: number; readonly y: number };

const startDistance = 8;
const dismissDistance = 72;
/** 短くても、勢いよく払えば消す（px / ミリ秒）。 */
const dismissSpeed = 0.4;

/** 知らせを、指で左右か上に払って消す。払いきらなければ、元の所に戻る。 */
export function useSwipeAway(onDismiss: () => void) {
  const swipeRef = useRef<Swipe>(undefined);

  const readMove = ({ clientX, clientY }: PointerEvent, { x, y }: Swipe) => {
    const left = clientX - x;
    const top = Math.min(0, clientY - y);
    return Math.abs(left) >= -top ? { left, top: 0 } : { left: 0, top };
  };
  const cancel = ({ currentTarget }: PointerEvent<HTMLElement>) => {
    swipeRef.current = undefined;
    currentTarget.style.removeProperty("transform");
  };

  return {
    onPointerCancel: cancel,
    onPointerDown: ({ clientX, clientY, isPrimary, pointerType, timeStamp }: PointerEvent) => {
      if (pointerType === "mouse" || !isPrimary) return;
      swipeRef.current = { startedAt: timeStamp, x: clientX, y: clientY };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const swipe = swipeRef.current;
      if (swipe === undefined) return;
      const { currentTarget, pointerId } = event;
      const { left, top } = readMove(event, swipe);
      if (!currentTarget.hasPointerCapture(pointerId)) {
        if (Math.hypot(left, top) < startDistance) return;
        // ボタンの上から払っても、そのボタンを押したことにしない。
        currentTarget.setPointerCapture(pointerId);
      }
      currentTarget.style.transform = `translate(${left}px, ${top}px)`;
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const swipe = swipeRef.current;
      const { currentTarget, pointerId, timeStamp } = event;
      if (swipe === undefined) return;
      const { left, top } = readMove(event, swipe);
      const distance = Math.hypot(left, top);
      const speed = distance / Math.max(1, timeStamp - swipe.startedAt);
      const isSwiped = currentTarget.hasPointerCapture(pointerId);
      cancel(event);
      if (!isSwiped || (distance < dismissDistance && speed < dismissSpeed)) return;
      const toTransform = (scale: number) => `translate(${left * scale}px, ${top * scale}px)`;
      const leaving = currentTarget.animate(
        [{ transform: toTransform(1) }, { opacity: 0, transform: toTransform(2) }],
        { duration: 150, easing: "ease-out", fill: "forwards" },
      );
      leaving.addEventListener("finish", () => {
        onDismiss();
        leaving.cancel();
      });
    },
  };
}
