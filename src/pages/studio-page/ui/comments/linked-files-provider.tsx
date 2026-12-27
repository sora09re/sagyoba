import type { ReactNode } from "react";
import type { CommentId, SyncedFileName } from "#shared/values.ts";
import { findFileReferences } from "../../model/comments/file-references";
import { toLinkedFiles } from "../../model/comments/linked-files";
import type { useFileSync } from "../../model/file-sync/use-file-sync";
import { CommentFilesContext } from "./comment-files-context";
import { FileReferencesContext } from "./file-references-context";

type LinkedFilesProviderProps = {
  readonly children: ReactNode;
  readonly fileName: SyncedFileName | undefined;
  readonly fileSync: Pick<
    ReturnType<typeof useFileSync>,
    "commentLogs" | "receivedFiles" | "folders" | "listedFiles"
  >;
  readonly onOpenFile: (name: string) => boolean;
  readonly onOpenThread: (name: SyncedFileName, threadId: CommentId) => void;
};

/** コメントからリンクできるファイルと、開いているファイルを参照している所を渡す。 */
export function LinkedFilesProvider({
  children,
  fileName,
  fileSync: { commentLogs, receivedFiles, folders, listedFiles },
  onOpenFile,
  onOpenThread,
}: LinkedFilesProviderProps) {
  const files = toLinkedFiles(listedFiles);
  const references =
    fileName === undefined
      ? []
      : findFileReferences({
          fileName,
          files,
          folder: folders.layout?.places.find(({ name }) => name === fileName)?.folder,
          logs: commentLogs,
          received: receivedFiles,
        });
  return (
    <CommentFilesContext
      value={{
        files,
        linkable: files.filter(({ name }) => name !== fileName),
        openFile: onOpenFile,
      }}
    >
      <FileReferencesContext
        value={{
          onOpen: (reference) => {
            if (reference.kind === "comment") onOpenThread(reference.file.name, reference.threadId);
            else onOpenFile(reference.file.name);
          },
          references,
        }}
      >
        {children}
      </FileReferencesContext>
    </CommentFilesContext>
  );
}
