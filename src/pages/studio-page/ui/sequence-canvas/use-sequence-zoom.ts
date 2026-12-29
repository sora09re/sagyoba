import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { SequenceCanvasMetrics } from "./sequence-canvas-geometry";
import {
  limitZoom,
  type Point,
  toFitZoom,
  toOpeningZoom,
  toZoomedScroll,
} from "./sequence-zoom-geometry";

type Pinch = Point & { readonly distance: number };

/** ホイールを1目盛り回したときに、React Flow の図と同じくらい変わる割合。 */
const wheelStep = 0.01;
/** 1回のホイールで一気に変わりすぎないようにする。 */
const maxWheelDelta = 25;

/**
 * シーケンス図の拡大と縮小。ボタン、⌘・Ctrl を押しながらのホイール（トラックパッドの
 * つまむ操作も同じイベントで届く）、2本の指のつまむ操作で変える。
 */
export function useSequenceZoom({
  metrics,
  onPinchStart,
}: {
  readonly metrics: SequenceCanvasMetrics;
  /** 1本目の指で始まっていた、並べ替えなどのドラッグをやめる。 */
  readonly onPinchStart: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pinchRef = useRef<Pinch>(undefined);
  const [zoom, setZoom] = useState(1);
  // 指やポインターの下にあるものが、その場に残るように送る。
  const zoomAt = (nextZoom: number, point?: Point) => {
    const stage = stageRef.current;
    if (stage === null) return;
    const next = limitZoom(nextZoom);
    const scroll = toZoomedScroll({ next, point, stage, zoom });
    flushSync(() => {
      setZoom(next);
    });
    stage.scrollTo(scroll);
  };
  const openAtReadableSize = useEffectEvent(() => {
    if (stageRef.current !== null) setZoom(toOpeningZoom(stageRef.current, metrics));
  });
  const handleWheel = useEffectEvent((event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const delta = Math.max(-maxWheelDelta, Math.min(maxWheelDelta, event.deltaY));
    zoomAt(zoom * Math.exp(-delta * wheelStep), { x: event.clientX, y: event.clientY });
  });
  const handleTouch = useEffectEvent((event: TouchEvent) => {
    const pinch = toPinch(event.touches);
    const last = pinchRef.current;
    pinchRef.current = pinch;
    if (pinch === undefined) return;
    if (event.cancelable) event.preventDefault();

    if (last === undefined) {
      onPinchStart();
      return;
    }

    stageRef.current?.scrollBy(last.x - pinch.x, last.y - pinch.y);
    zoomAt(zoom * (pinch.distance / last.distance), pinch);
  });

  useLayoutEffect(() => {
    openAtReadableSize();
  }, []);
  useEffect(() => {
    const stage = stageRef.current;
    const stop = new AbortController();
    // React のハンドラーは passive になり、ページの拡大を止められない。
    const options = { passive: false, signal: stop.signal };
    stage?.addEventListener("wheel", handleWheel, options);
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) {
      stage?.addEventListener(type, handleTouch, options);
    }
    return () => {
      stop.abort();
    };
  }, []);

  return {
    fit: () => {
      const stage = stageRef.current;
      if (stage === null) return;
      setZoom(toFitZoom(stage, metrics));
      stage.scrollTo({ left: 0, top: 0 });
    },
    stageRef,
    zoom,
    zoomAt,
  };
}

function toPinch(touches: TouchList): Pinch | undefined {
  const [first, second] = touches;
  if (touches.length !== 2 || first === undefined || second === undefined) return undefined;
  return {
    distance: Math.max(
      1,
      Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
    ),
    x: (first.clientX + second.clientX) / 2,
    y: (first.clientY + second.clientY) / 2,
  };
}
