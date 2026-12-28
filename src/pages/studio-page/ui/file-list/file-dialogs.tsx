import type { Subfolder } from "#shared/folders.ts";
import type { FlowchartCreationInput } from "../../model/flowchart-editor/flowchart-creation-options";
import { CreateFileModal } from "../file-creation/create-file-modal";
import { ImportFlowchartModal } from "../file-creation/import-flowchart-modal";

/** 開いている画面。どれも開いていなければ undefined。 */
export type OpenedDialog = "create" | "import" | undefined;

type FileDialogsProps = {
  /** 新しいファイルを入れるフォルダ。なければ、図のフォルダの直下に作る。 */
  readonly createFolder: Subfolder | undefined;
  readonly isConnected: boolean;
  readonly onClose: () => void;
  readonly onCreateFile: (input: FlowchartCreationInput, folder?: Subfolder) => void;
  readonly onImportFile: (source: string, title: string) => Promise<void>;
  readonly opened: OpenedDialog;
};

/** 「新規作成」と「Mermaid からインポート」の画面。 */
export function FileDialogs({
  createFolder,
  isConnected,
  onClose,
  onCreateFile,
  onImportFile,
  opened,
}: FileDialogsProps) {
  return (
    <>
      <ImportFlowchartModal
        opened={opened === "import"}
        onClose={onClose}
        onImport={onImportFile}
      />
      <CreateFileModal
        isConnected={isConnected}
        opened={opened === "create"}
        onClose={onClose}
        onCreateFile={(input) => {
          onCreateFile(input, createFolder);
        }}
      />
    </>
  );
}
