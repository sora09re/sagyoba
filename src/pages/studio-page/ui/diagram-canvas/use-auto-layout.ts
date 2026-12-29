import { useRef, useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { waitForFrame } from "./canvas-pointer";

export function useAutoLayout(layout: (() => Promise<unknown>) | undefined, fitView: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const arrange = async () => {
    if (layout === undefined || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await layout();
      // Wait for React Flow to receive the saved positions before fitting the viewport.
      await waitForFrame();
      fitView();
    } catch {
      setError(t("自動整列に失敗しました。もう一度お試しください。"));
    }
    pending.current = false;
    setBusy(false);
  };
  return { arrange, busy, error, disabled: layout === undefined || busy };
}
