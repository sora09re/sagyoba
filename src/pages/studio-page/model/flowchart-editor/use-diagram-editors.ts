import { retitleStudioFile, type StudioFile } from "../../../../entities/flowchart";
import { useDiagramEditor } from "./use-diagram-editor";
import { createSequenceDiagramEditor } from "./use-sequence-diagram-editor";
import { useTextDiagramHistory } from "./use-text-diagram-history";

/** 図の種類ごとの編集をまとめる。元に戻す・やり直すは、選んでいる図の種類の履歴を使う。 */
export function useDiagramEditors(
  selectedStudioFile: StudioFile | undefined,
  saveDiagram: <TDiagram extends StudioFile>(diagram: TDiagram) => Promise<TDiagram>,
) {
  const isFlowchart = selectedStudioFile?.type === "flowchart";
  const { applyFlowchartUpdate, ...flowchartEditor } = useDiagramEditor(
    isFlowchart ? selectedStudioFile : undefined,
    saveDiagram,
  );
  const otherHistory = useTextDiagramHistory(
    isFlowchart ? undefined : selectedStudioFile,
    saveDiagram,
  );
  const { canRedo, canUndo, redo, undo } =
    isFlowchart || selectedStudioFile === undefined ? flowchartEditor : otherHistory;

  /** ファイルの変更を、編集と同じように履歴に残して反映する。undefined なら何も変えない。 */
  const applyDiagramUpdate = async (update: (diagram: StudioFile) => StudioFile | undefined) => {
    const outcome: { replacement?: StudioFile } = {};
    if (isFlowchart) {
      await applyFlowchartUpdate((current) => {
        const next = update(current);
        if (next?.type === "flowchart") return next;
        outcome.replacement = next;
        return current;
      });
    } else {
      await otherHistory.apply((current) => {
        const next = update(current) ?? current;
        if (next.type !== "flowchart") return next;
        outcome.replacement = next;
        return current;
      });
    }
    // 図の種類がフローチャートとほかの種類のあいだで変わったら、履歴は分かれるので、そのまま入れ替える。
    if (outcome.replacement !== undefined) await saveDiagram(outcome.replacement);
  };

  return {
    ...flowchartEditor,
    ...createSequenceDiagramEditor(otherHistory.applySequenceDiagramEdit),
    applyClassDiagramEdit: otherHistory.applyClassDiagramEdit,
    applyDiagramUpdate,
    applyErDiagramEdit: otherHistory.applyErDiagramEdit,
    applyKanbanEdit: otherHistory.applyKanbanEdit,
    applyMindmapEdit: otherHistory.applyMindmapEdit,
    applyMarkdownText: otherHistory.applyMarkdownText,
    applyTableEdit: otherHistory.applyTableEdit,
    applyStateDiagramEdit: otherHistory.applyStateDiagramEdit,
    canRedo,
    canUndo,
    redo,
    /** 開いている図の名前を変える。ほかの編集と同じように、元に戻せる。 */
    renameDiagram: (id: string, title: string) =>
      applyDiagramUpdate((diagram) =>
        diagram.id === id ? retitleStudioFile(diagram, title) : undefined,
      ),
    undo,
  };
}
