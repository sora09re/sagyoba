import { useStudioFiles } from "../model/session/use-studio-files";
import { useActivePane } from "../model/session/use-active-pane";
import { usePanelLayout } from "../model/studio-tools/use-panel-layout";
import { useFileTrail } from "../model/workspace/use-file-trail";
import { toSideFilesState, useStudioPane } from "../model/session/use-studio-pane";
import { FilesPanel } from "./file-list/files-panel";
import { DiagramCanvas } from "./diagram-canvas";
import { MenuHeader } from "./menu-header";
import { StudioNotices } from "./studio-notices";
import { StudioShell } from "./studio-shell";
import { useNotifications } from "./use-notifications";

export function StudioPage() {
  const filesState = useStudioFiles();
  const panels = usePanelLayout();
  const { fileSync, selectedStudioFile, side } = filesState;
  const mainPane = useStudioPane(filesState);
  const sidePane = useStudioPane(toSideFilesState(filesState));
  const selectFile = (id: string) => {
    mainPane.history.clearSelection();
    void filesState.selectFile(id);
  };
  const openFile = (id: string) => {
    selectFile(id);
    panels.closeOverlay();
  };
  const trail = useFileTrail({
    files: filesState.studioFiles,
    onOpen: openFile,
    openedId: selectedStudioFile?.id,
  });
  const notifications = useNotifications({ main: mainPane, side: sidePane }, selectFile);
  const { schedules } = notifications;
  const openThread = (place: Parameters<typeof notifications.open>[0]) => {
    notifications.open(place);
    panels.closeOverlay();
  };
  useActivePane(fileSync, side.isActive ? sidePane : mainPane);

  return (
    <StudioShell
      ai={fileSync.ai}
      panels={panels}
      diagramsPanel={
        <FilesPanel
          fileSync={fileSync}
          header={
            <MenuHeader
              ai={fileSync.ai}
              notifications={{
                held: notifications.held,
                messages: notifications.messages,
                onOpen: openThread,
                onOpenRuns: schedules.openResults,
                onReadAll: notifications.readAll,
                runs: schedules.unseen,
              }}
              schedules={schedules}
              onClose={panels.isOverlay ? panels.closeOverlay : undefined}
            />
          }
          studioFiles={filesState.studioFiles}
          selectedStudioFileId={selectedStudioFile?.id}
          side={side}
          onCreateFile={(input, folder) => {
            void filesState.createFlowchartDiagram(input, folder);
            panels.closeOverlay();
          }}
          onDuplicateFile={(id) => {
            void filesState.duplicateFile(id);
            panels.closeOverlay();
          }}
          onImportFile={filesState.importMermaidDiagram}
          onDeleteFile={(id) => void filesState.deleteFile(id)}
          onOpenThread={openThread}
          onRenameFile={(id, title) => void filesState.renameDiagram(id, title)}
          onSelectFile={openFile}
        />
      }
      canvas={<DiagramCanvas main={mainPane} side={sidePane} trail={trail} />}
      notice={
        <StudioNotices
          main={mainPane}
          schedules={schedules}
          side={sidePane}
          onSelectFile={openFile}
        />
      }
    />
  );
}
