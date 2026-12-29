import type { FlowchartDiagram, SelectedElement } from "@/entities/flowchart";
import { useIsPhone } from "../comments/is-phone";
import { CanvasToolbar } from "./canvas-toolbar";
import { FlowGroupDropHint } from "./flow-group-drop-hint";
import { PhoneControls } from "./phone-controls";
import type { useFlowchartCanvas } from "./use-flowchart-canvas";

export type FlowchartCanvasControlsProps = {
  readonly canvas: ReturnType<typeof useFlowchartCanvas>;
  readonly diagram: FlowchartDiagram;
  readonly selectedElement: SelectedElement | undefined;
};

/** キャンバスに重ねる、グループに入れるときの案内とツールバー。図を編集できるときだけ出す。 */
export function FlowchartCanvasControls(props: FlowchartCanvasControlsProps) {
  const { canvas, diagram } = props;
  const { autoLayout, canvasRef, clearSelection, clipboard, groupDrop, groups } = canvas;
  const isPhone = useIsPhone();

  return (
    <>
      {groupDrop.dropHint !== undefined && <FlowGroupDropHint state={groupDrop.dropHint} />}
      {isPhone ? (
        <PhoneControls {...props} />
      ) : (
        <CanvasToolbar
          canDeleteSelection={
            canvas.selectedElements.nodeIds.length > 0 || canvas.selectedElements.edgeIds.length > 0
          }
          canGroupSelection={groups.canGroupSelection}
          nodeGroupMove={groups.nodeGroupMove}
          onAddNode={canvas.handleAddNodeAtCenter}
          onDeleteSelection={canvas.deleteSelection}
          onGroupSelection={() => void groups.groupSelectedNodes()}
          clipboard={clipboard}
          image={{ layerRef: canvasRef, onBeforeCapture: clearSelection, title: diagram.title }}
          autoLayout={autoLayout}
        />
      )}
    </>
  );
}
