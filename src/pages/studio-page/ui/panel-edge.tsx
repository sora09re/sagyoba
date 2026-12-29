import { useWindowEvent } from "@mantine/hooks";
import type { ComponentProps, ReactNode } from "react";
import type { AiPresence } from "#shared/sync-protocol.ts";
import { t } from "../../../shared/lib/i18n";
import type { PanelLayout } from "../model/studio-tools/use-panel-layout";
import { MenuButtonContext } from "./pane-chrome/menu-button-context";
import { MenuResizeHandle } from "./menu-resize-handle";
import { PanelHandle, PanelMenuButton } from "./panel-handle";
import { isTypingKey } from "../../../shared/lib/keyboard";

type PanelToggleProps = {
  readonly panels: PanelLayout;
  readonly presence: readonly AiPresence[] | undefined;
};

/** 狭い画面では、メニューを開くボタンを、キャンバスの上の帯に渡す。 */
export function MenuButtonProvider({
  children,
  panels,
  presence,
}: PanelToggleProps & { readonly children: ReactNode }) {
  const button = panels.isNarrow ? (
    <PanelMenuButton isOpen={panels.isOpen} presence={presence} onToggle={panels.toggle} />
  ) : undefined;
  return <MenuButtonContext value={button}>{children}</MenuButtonContext>;
}

/** メニューとキャンバスの境目に置くもの。取っ手は、上の帯にボタンがない広い画面だけに出す。 */
export function PanelEdge({
  onResize,
  panels,
  presence,
  width,
}: PanelToggleProps & ComponentProps<typeof MenuResizeHandle>) {
  return (
    <>
      {panels.isOverlay && panels.isOpen && <PanelBackdrop onClose={panels.closeOverlay} />}
      {panels.isOpen && <MenuResizeHandle width={width} onResize={onResize} />}
      {!panels.isNarrow && (
        <PanelHandle isOpen={panels.isOpen} presence={presence} onToggle={panels.toggle} />
      )}
    </>
  );
}

const captureOptions = { capture: true };

/** 重ねたパネルの外側。押すか Escape で、パネルを閉じる。 */
function PanelBackdrop({ onClose }: { readonly onClose: () => void }) {
  // 下のキャンバスより先に受け取る。パネルから開いたダイアログは、ダイアログだけを閉じる。
  useWindowEvent(
    "keydown",
    (event) => {
      const isInDialog =
        event.target instanceof Element && event.target.closest("[role=dialog]") !== null;
      if (event.key !== "Escape" || isTypingKey(event) || isInDialog) return;
      event.stopPropagation();
      onClose();
    },
    captureOptions,
  );
  return (
    <button
      aria-label={t("パネルを閉じる")}
      className="app-layout-backdrop"
      type="button"
      onClick={onClose}
    />
  );
}
