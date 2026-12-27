import { useState, type ReactNode } from "react";
import { useMenuWidth } from "../model/studio-tools/use-menu-width";
import type { PanelLayout } from "../model/studio-tools/use-panel-layout";
import { ConnectAiModal } from "./connect-ai-modal";
import { ConnectAiContext } from "./common/connect-ai-context";
import { useLingering } from "./common/use-lingering";
import { MenuButtonProvider, PanelEdge } from "./panel-edge";
import type { MenuAiProps } from "./menu-header";
import "./studio-page.css";

/** studio-page.css の、図一覧が動く長さとそろえる。 */
const filesPanelSlideMilliseconds = 220;

type StudioShellProps = {
  /** コメントを待っている AI と、その動かし方。同期していなければ undefined。 */
  readonly ai: MenuAiProps | undefined;
  readonly canvas: ReactNode;
  readonly diagramsPanel: ReactNode;
  readonly notice?: ReactNode;
  readonly panels: PanelLayout;
};

export function StudioShell({ ai, canvas, diagramsPanel, notice, panels }: StudioShellProps) {
  const [isAiGuideOpen, setIsAiGuideOpen] = useState(false);
  const { isDragging, resize, style, width } = useMenuWidth();
  const presence = ai?.presence;
  // 閉じるときは、動き終わるまで残す。
  const isFilesPanelShown = useLingering(panels.isOpen, filesPanelSlideMilliseconds);
  const openAiGuide = () => {
    setIsAiGuideOpen(true);
  };

  return (
    <div className="app-shell" style={style}>
      <main className="app-main">
        <div className="app-layout" data-diagrams={panels.isOpen} data-resizing={isDragging}>
          {isFilesPanelShown && (
            <div className="diagrams-slot" inert={!panels.isOpen}>
              {diagramsPanel}
            </div>
          )}
          <ConnectAiContext value={presence?.length === 0 ? openAiGuide : undefined}>
            <MenuButtonProvider panels={panels} presence={presence}>
              <div className="app-canvas-area">{canvas}</div>
            </MenuButtonProvider>
          </ConnectAiContext>
          <PanelEdge panels={panels} presence={presence} width={width} onResize={resize} />
        </div>
      </main>
      {notice}
      <ConnectAiModal
        ai={ai}
        isOpen={isAiGuideOpen}
        onClose={() => {
          setIsAiGuideOpen(false);
        }}
      />
    </div>
  );
}
