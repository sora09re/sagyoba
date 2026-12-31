import { useEffect, useRef, type RefObject } from "react";

const noCleanup = () => {};

export function useCanvasKeyDown(
  canvasRef: RefObject<HTMLElement | null>,
  onKeyDown: (event: KeyboardEvent) => void,
): void {
  const onKeyDownRef = useRef(onKeyDown);

  useEffect(() => {
    onKeyDownRef.current = onKeyDown;
  }, [onKeyDown]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return noCleanup;
    const listener = (event: KeyboardEvent) => {
      onKeyDownRef.current(event);
    };
    canvas.addEventListener("keydown", listener);
    return () => {
      canvas.removeEventListener("keydown", listener);
    };
  }, [canvasRef]);
}
