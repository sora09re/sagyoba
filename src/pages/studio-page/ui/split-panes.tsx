import { useRef, useState, type ReactNode } from "react";
import { t } from "../../../shared/lib/i18n";
import {
  defaultPaneShare,
  limitPaneWidth,
  readPaneShare,
  storePaneShare,
} from "../model/studio-tools/pane-share";
import { EdgeResizeHandle } from "../../../shared/ui/edge-resize-handle";
import { SplitContext } from "./pane-chrome/split-context";
import "./split-panes.css";

declare module "react" {
  interface CSSProperties {
    readonly "--pane-share"?: string;
  }
}

type SplitPanesProps = {
  readonly children: ReactNode;
  readonly isSplit: boolean;
};

/** 左右に並べる画面の入れ物。並べているときは、境目を引いて幅を変えられる。 */
export function SplitPanes({ children, isSplit }: SplitPanesProps) {
  // 引くたびに図を描き直さないよう、割合はここだけで持つ。
  const [share, setShare] = useState(readPaneShare);
  const panesRef = useRef<HTMLDivElement>(null);
  const readPanesWidth = () => panesRef.current?.clientWidth ?? window.innerWidth;
  const toShare = (width: number) => (width / readPanesWidth()) * 100;
  const finish = (next: number) => {
    setShare(next);
    storePaneShare(next);
  };

  return (
    <div
      ref={panesRef}
      className="canvas-panes"
      data-split={isSplit}
      style={{ "--pane-share": `${share}%` }}
    >
      <SplitContext value={isSplit}>{children}</SplitContext>
      {isSplit && (
        <EdgeResizeHandle
          className="edge-resize pane-resize"
          label={t("左右の幅を変える")}
          limit={(width) => limitPaneWidth(width, readPanesWidth())}
          readWidth={() => limitPaneWidth((share / 100) * readPanesWidth(), readPanesWidth())}
          onReset={() => {
            finish(defaultPaneShare);
          }}
          onResize={(width) => {
            setShare(toShare(width));
          }}
          onStore={(width) => {
            finish(toShare(width));
          }}
        />
      )}
    </div>
  );
}
