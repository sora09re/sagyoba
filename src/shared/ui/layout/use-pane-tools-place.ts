import { useState } from "react";

/** 画面の上の帯の、ボタンを並べる所を覚える。 */
export function usePaneToolsPlace() {
  const [element, setElement] = useState<HTMLElement>();
  return {
    place: { element },
    toolsRef: (next: HTMLElement | null) => {
      setElement(next ?? undefined);
    },
  };
}
