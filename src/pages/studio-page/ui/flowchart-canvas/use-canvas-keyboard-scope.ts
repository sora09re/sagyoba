import { useState, type FocusEvent, type PointerEvent } from "react";
import { disabledReactFlowKey } from "../diagram-canvas/canvas-view-props";

/**
 * キー操作に反応する範囲。
 * - window: ページのどこでキーを押しても反応する（sagyoba のアプリ）。
 * - focused: キャンバスにフォーカスがあるときだけ反応する（1ページに図を何枚も置く埋め込み）。
 */
export type CanvasKeyboardScope = "focused" | "window";

type ReactFlowKeyCodes = {
  readonly multiSelectionKeyCode?: null;
  readonly panActivationKeyCode?: null;
  readonly selectionKeyCode?: null;
  readonly zoomActivationKeyCode?: null;
};

const disabledReactFlowKeyCodes: ReactFlowKeyCodes = {
  multiSelectionKeyCode: disabledReactFlowKey,
  panActivationKeyCode: disabledReactFlowKey,
  selectionKeyCode: disabledReactFlowKey,
  zoomActivationKeyCode: disabledReactFlowKey,
};

export function useCanvasKeyboardScope(scope: CanvasKeyboardScope) {
  const [hasFocus, setHasFocus] = useState(false);

  if (scope === "window") {
    return { isActive: true, reactFlowKeyCodes: {}, sectionProps: {} };
  }

  return {
    isActive: hasFocus,
    /** フォーカスがないあいだは、React Flow が document で拾う Shift や Space などのキーも止める。 */
    reactFlowKeyCodes: hasFocus ? {} : disabledReactFlowKeyCodes,
    sectionProps: {
      tabIndex: -1,
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (!isInside(event.currentTarget, event.relatedTarget)) setHasFocus(false);
      },
      onFocus: () => {
        setHasFocus(true);
      },
      // React Flow（d3-zoom）は押したときの既定の動きを止めるので、フォーカスが移らない。自分で移す。
      onPointerDownCapture: (event: PointerEvent<HTMLElement>) => {
        const section = event.currentTarget;
        if (!isInside(section, toActiveElement(section))) section.focus({ preventScroll: true });
      },
    },
  };
}

const noActiveElement: Element | undefined = undefined;

function isInside(container: HTMLElement, target: EventTarget | null | undefined): boolean {
  return target instanceof Node && container.contains(target);
}

/** Shadow DOM の中では、document.activeElement ではなく、その根の activeElement を見る。 */
function toActiveElement(element: HTMLElement): Element | undefined {
  const root = element.getRootNode();
  if (!(root instanceof Document || root instanceof ShadowRoot)) return noActiveElement;
  return root.activeElement ?? noActiveElement;
}
