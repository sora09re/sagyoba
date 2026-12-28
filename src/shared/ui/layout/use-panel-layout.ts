import { useMediaQuery } from "@mantine/hooks";
import { useState } from "react";
import { readStoredBoolean, storeBoolean } from "../../lib/storage";

export type PanelLayout = ReturnType<typeof usePanelLayout>;

const storageKey = "sagyoba:diagrams-panel-open";

/** studio-page.css の幅の区切りとそろえる。 */
const narrowQuery = "(max-width: 1100px)";
const overlayQuery = "(max-width: 760px)";
const readAtOnce = { getInitialValueInEffect: false };

/** スマホのように、メニューを重ねて出すほど狭いか。 */
export function useIsOverlay(): boolean {
  return useMediaQuery(overlayQuery, false, readAtOnce);
}

/**
 * 左のメニューの開閉。
 * 広い画面では開いておけて、次に開いたときも覚えている。
 * 狭い画面では、キャンバスを広く使えるように閉じて始める。もっと狭いときは、上に重ねて出す。
 */
export function usePanelLayout() {
  const isNarrow = useMediaQuery(narrowQuery, false, readAtOnce);
  const isOverlay = useIsOverlay();
  const [isWideOpen, setIsWideOpen] = useState(() => readStoredBoolean(storageKey, true));
  const [isNarrowOpen, setIsNarrowOpen] = useState(false);

  return {
    closeOverlay: () => {
      if (isOverlay) setIsNarrowOpen(false);
    },
    /** タブレットより狭いか。開閉のボタンを、境目ではなく上の帯に出す。 */
    isNarrow,
    isOpen: isNarrow ? isNarrowOpen : isWideOpen,
    isOverlay,
    toggle: () => {
      if (isNarrow) {
        setIsNarrowOpen(!isNarrowOpen);
        return;
      }
      setIsWideOpen(!isWideOpen);
      storeBoolean(storageKey, !isWideOpen);
    },
  };
}
