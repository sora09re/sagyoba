import type { StudioPane } from "../model/studio-tools/use-studio-pane";
import { CommentedDiagram } from "./commented-diagram";
import { KeepInScrapProvider } from "./scrap/keep-in-scrap-provider";
import { HistoryControlsContext } from "./pane-chrome/history-controls-context";
import { MermaidCodeContext } from "./pane-chrome/mermaid-code-context";
import { DiagramCanvasByType } from "./diagram-canvas-by-type";
import { ElementEditorFields } from "./element-editor-fields";
import { FileChangeStyle } from "./file-change-style";
import { SourceView } from "./source-view/source-view";
import { openThread } from "./open-thread";

/** 左右の画面の1つに出す、図やノートの編集画面。 */
export function PaneCanvas({
  name,
  other,
  pane,
}: {
  readonly name: "main" | "side";
  /** 左右のもう片方。並べていないときは、何も開いていない。 */
  readonly other: StudioPane;
  readonly pane: StudioPane;
}) {
  const { editedId, filesState, history, selected, selection } = pane;
  const { canRedo, canUndo, fileSync, mermaidCode, selectedStudioFile } = filesState;
  if (selected.isSourceShown && selectedStudioFile !== undefined && fileSync.source !== undefined) {
    return (
      <SourceView
        key={selectedStudioFile.id}
        id={selectedStudioFile.id}
        isConnected={fileSync.isConnected}
        source={fileSync.source}
        title={selectedStudioFile.title}
        onWrite={fileSync.writeSource}
      />
    );
  }
  const canvas = (
    <DiagramCanvasByType filesState={filesState} selected={selected} selection={selection} />
  );

  return (
    <HistoryControlsContext
      value={{
        canRedo,
        canUndo,
        onRedo: history.redoAndClearSelection,
        onUndo: history.undoAndClearSelection,
      }}
    >
      <FileChangeStyle {...fileSync.highlight} scope={`[data-pane="${name}"]`} />
      {selectedStudioFile === undefined ? (
        canvas
      ) : (
        <KeepInScrapProvider file={selectedStudioFile} onEdit={filesState.applyNoteEdit}>
          <CommentedDiagram
            key={selectedStudioFile.id}
            diagram={selectedStudioFile}
            editor={
              editedId === undefined
                ? undefined
                : {
                    fields: <ElementEditorFields diagram={selectedStudioFile} pane={pane} />,
                    id: editedId,
                  }
            }
            fileName={fileSync.fileName}
            fileSync={fileSync}
            onOpenFile={filesState.openFile}
            onOpenThread={(fileName, threadId) => {
              openThread({ other, pane }, fileName, threadId);
            }}
            view={selected.commentView}
            onChangeView={selected.changeCommentView}
          >
            <MermaidCodeContext value={mermaidCode}>{canvas}</MermaidCodeContext>
          </CommentedDiagram>
        </KeepInScrapProvider>
      )}
    </HistoryControlsContext>
  );
}
