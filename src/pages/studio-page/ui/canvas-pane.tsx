import { use, type PointerEvent, type ReactNode, type SyntheticEvent } from "react";
import { ActivePaneContext } from "../model/active-pane-context";
import { MenuButtonContext } from "./pane-chrome/menu-button-context";
import { PaneToolsContext } from "./pane-chrome/pane-tools-context";
import { usePaneToolsPlace } from "./pane-chrome/use-pane-tools-place";
import { PaneHeader, type PaneHeaderProps } from "./pane-header";

type CanvasPaneProps = {
  readonly children: ReactNode;
  /** 上の帯に出すもの。何も開いていなければ undefined。 */
  readonly header: Omit<PaneHeaderProps, "menuButton" | "name"> | undefined;
  /** 左右に並べているうちの、最後に触ったほうか。 */
  readonly isActive: boolean;
  readonly isSplit: boolean;
  readonly name: "main" | "side";
  readonly onActivate: () => void;
};

/** 左右に並べる画面の1つ分。 */
export function CanvasPane({
  children,
  header,
  isActive,
  isSplit,
  name,
  onActivate,
}: CanvasPaneProps) {
  const { place, toolsRef } = usePaneToolsPlace();
  const shellMenuButton = use(MenuButtonContext);
  const menuButton = name === "main" ? shellMenuButton : undefined;

  return (
    <div
      className="canvas-pane"
      data-active={isActive}
      data-pane={name}
      role="presentation"
      onFocusCapture={onActivate}
      onKeyDownCapture={onActivate}
      onPointerDownCapture={(event) => {
        // 並べているときは、もう片方で書きかけの文字を、そちらの図に決めてから移る。
        if (isSplit) leaveOtherPane(event);
        if (event.shiftKey) clearOutsideSelection(event);
        onActivate();
      }}
    >
      {header !== undefined && (
        <PaneHeader {...header} menuButton={menuButton} name={name} toolsRef={toolsRef} />
      )}
      {/* 何も開いていなくても、メニューは開けるようにする。 */}
      {header === undefined && menuButton !== undefined && (
        <header className="canvas-pane-header">{menuButton}</header>
      )}
      <ActivePaneContext value={isActive}>
        <PaneToolsContext value={place}>
          <div className="canvas-pane-body">{children}</div>
        </PaneToolsContext>
      </ActivePaneContext>
    </div>
  );
}

/** キャンバスを押しても、外の入力欄からフォーカスが移らないことがある。残ると、キーがそちらに届く。 */
function leaveOtherPane({ currentTarget }: SyntheticEvent<HTMLElement>): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && !currentTarget.contains(focused)) focused.blur();
}

/**
 * ブラウザは Shift を押しながらのドラッグで、残っている文字の選択を広げ、フォーカスもそこへ戻す。
 * 図をドラッグしたときに隣のノートが選択されないよう、この画面の外にある選択を先に外す。
 */
function clearOutsideSelection({ currentTarget, target }: PointerEvent<HTMLElement>): void {
  // メニューなど、画面の外（portal）に描いた部品を押したときも React では届くので、除く。
  if (!(target instanceof Node) || !currentTarget.contains(target)) return;
  const selection = document.getSelection();
  if (selection?.anchorNode && !currentTarget.contains(selection.anchorNode)) {
    selection.removeAllRanges();
  }
}
