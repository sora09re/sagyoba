import { useEffect, useState } from "react";

const noticeDurationMs = 4000;

type Notice = { readonly id: number; readonly message: string };

/** キャンバスの上に、しばらくだけ出す案内（つなげない理由など）。 */
export function useStateNotice() {
  const [notice, setNotice] = useState<Notice | undefined>();

  useEffect(() => {
    // 案内が変わるたびに、消えるまでの時間を数え直す。
    const timer =
      notice === undefined
        ? undefined
        : setTimeout(() => {
            setNotice(undefined);
          }, noticeDurationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [notice]);

  return {
    notice: notice?.message,
    showNotice: (message: string) => {
      setNotice((current) => ({ id: (current?.id ?? 0) + 1, message }));
    },
  };
}
