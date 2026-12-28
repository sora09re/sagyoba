import type { StudioFile } from "@/entities/studio-file";
import type { StudioPane } from "../../model/studio-tools/use-studio-pane";
import type { FileTrailSteps } from "../../model/use-file-trail";
import { CanvasPane } from "./canvas-pane";
import { CreateInSide } from "../file-creation/create-in-side";
import { PaneCanvas } from "./pane-canvas";
import { SourceButton } from "../source-view/source-button";
import { SplitPanes } from "./split-panes";

type DiagramCanvasProps = {
  /** 左で開いたファイルの行き来。 */
  readonly trail: FileTrailSteps;
  readonly main: StudioPane;
  readonly side: StudioPane;
};

/** 開いている図やノート。右にもう1つ開いていれば、左右に並べる。 */
export function DiagramCanvas({ main, side, trail }: DiagramCanvasProps) {
  const { close, document, isActive, setIsActive } = main.filesState.side;
  const isSplit = document !== undefined;
  const opened = main.filesState.selectedStudioFile;

  return (
    <SplitPanes isSplit={isSplit}>
      <CanvasPane
        header={
          opened && {
            createInSide: !isSplit && <CreateInSide filesState={main.filesState} />,
            onClose: isSplit ? main.filesState.closeMain : undefined,
            onRename: toRename(main, opened),
            onSwap: isSplit
              ? () => {
                  // 右のものを左で開くと、左右が入れ替わる。
                  void main.filesState.selectFile(document.id);
                }
              : undefined,
            sourceButton: <SourceButton pane={main} />,
            title: opened.title,
            trail,
          }
        }
        isActive={!isActive}
        isSplit={isSplit}
        name="main"
        onActivate={() => {
          setIsActive(false);
        }}
      >
        <PaneCanvas name="main" other={side} pane={main} />
      </CanvasPane>
      {isSplit && (
        <CanvasPane
          header={{
            onClose: close,
            onRename: toRename(side, document),
            sourceButton: <SourceButton pane={side} />,
            title: document.title,
          }}
          isActive={isActive}
          isSplit
          name="side"
          onActivate={() => {
            setIsActive(true);
          }}
        >
          <PaneCanvas name="side" other={main} pane={side} />
        </CanvasPane>
      )}
    </SplitPanes>
  );
}

function toRename({ filesState }: StudioPane, { id }: Pick<StudioFile, "id">) {
  return (title: string) => void filesState.renameDiagram(id, title);
}
