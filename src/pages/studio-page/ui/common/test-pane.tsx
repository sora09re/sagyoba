import type { ReactNode } from "react";
import { PaneToolsContext, usePaneToolsPlace } from "../../../../shared/ui/controls";
import "../pane-header.css";

/** テストのために、ボタンの出る帯を、中身の上に付ける。 */
export function TestPane({ children }: { readonly children: ReactNode }) {
  const { place, toolsRef } = usePaneToolsPlace();
  return (
    <div className="canvas-pane" style={{ height: "100%" }}>
      <header className="canvas-pane-header">
        <div ref={toolsRef} className="canvas-pane-tools" />
      </header>
      <PaneToolsContext value={place}>
        <div className="canvas-pane-body">{children}</div>
      </PaneToolsContext>
    </div>
  );
}
