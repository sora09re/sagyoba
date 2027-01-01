import { useRef } from "react";

export type ResolutionFocus = {
  readonly keepNext: () => void;
  /** 替わりに出たボタンの ref に渡す。 */
  readonly takeOver: (button: HTMLButtonElement | null) => void;
};

/** 「解決済みにする」と「未解決に戻す」は置く所が違うので、押した人のフォーカスを、替わりのボタンへ移す。 */
export function useResolutionFocus(): ResolutionFocus {
  const isPressedRef = useRef(false);
  return {
    keepNext: () => {
      isPressedRef.current = true;
    },
    takeOver: (button) => {
      if (button === null || !isPressedRef.current) return;
      isPressedRef.current = false;
      button.focus({ preventScroll: true });
    },
  };
}
