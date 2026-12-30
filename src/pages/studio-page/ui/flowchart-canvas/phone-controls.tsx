import { use } from "react";
import type { FlowchartDiagram, SelectedElement } from "../../../../entities/flowchart";
import { HistoryControlsContext } from "../pane-chrome/history-controls-context";
import { DeletedItemNotice } from "../deleted-item-notice";
import { PhoneConnectBar } from "./phone-connect-bar";
import { PhoneSelectionBar } from "./phone-selection-bar";
import { PhoneToolbar } from "./phone-toolbar";
import { useDeletedNotice } from "./use-deleted-notice";
import type { useFlowchartCanvas } from "./use-flowchart-canvas";

export type FlowchartCanvasControlsProps = {
  readonly canvas: ReturnType<typeof useFlowchartCanvas>;
  readonly diagram: FlowchartDiagram;
  readonly selectedElement: SelectedElement | undefined;
};

/** スマホの画面の下の帯。選んでいるものに合わせて切り替える。 */
export function PhoneControls({ canvas, diagram, selectedElement }: FlowchartCanvasControlsProps) {
  const { connection } = canvas;
  const history = use(HistoryControlsContext);
  const deleted = useDeletedNotice(diagram);

  return (
    <>
      {deleted.message !== undefined && history !== undefined && (
        <div className="phone-deleted-notice">
          <DeletedItemNotice
            message={deleted.message}
            onExpire={deleted.dismiss}
            onRestore={() => {
              deleted.dismiss();
              history.onUndo();
            }}
          />
        </div>
      )}
      {connection.isConnecting && <PhoneConnectBar onCancel={connection.cancel} />}
      {!connection.isConnecting &&
        (canvas.clipboard.selectedCount > 0 || selectedElement !== undefined ? (
          <PhoneSelectionBar
            canvas={canvas}
            selectedElement={selectedElement}
            onConnect={connection.start}
            onDelete={() => {
              deleted.noteDeletion(canvas.selectedElements);
              canvas.deleteSelection();
            }}
          />
        ) : (
          <PhoneToolbar canvas={canvas} title={diagram.title} />
        ))}
    </>
  );
}
