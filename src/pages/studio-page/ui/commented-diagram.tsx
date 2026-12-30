import type { ComponentProps } from "react";
import type { CommentId, SyncedFileName } from "#shared/values.ts";
import { toFileKind } from "../../../entities/flowchart";
import { splitChatComments } from "../model/comments/chat-comments";
import { toComments, type Comments } from "../model/comments/comments";
import { useSeenMessages } from "../model/comments/seen-messages";
import type { useFileSync } from "../model/file-sync/use-file-sync";
import { ChatNote } from "./chat-note/chat-note";
import { LinkedFilesProvider } from "./comments/linked-files-provider";
import { CommentSurface } from "./comments/comment-surface";

type CommentedDiagramProps = Pick<
  ComponentProps<typeof CommentSurface>,
  "children" | "diagram" | "editor" | "onChangeView" | "view"
> & {
  readonly fileName: SyncedFileName | undefined;
  readonly fileSync: ReturnType<typeof useFileSync>;
  /** コメントのリンクから、同じフォルダのファイルを開く。 */
  readonly onOpenFile: (name: string) => boolean;
  /** 参照しているコメントの会話を開く。 */
  readonly onOpenThread: (name: SyncedFileName, threadId: CommentId) => void;
};

/** ファイルのコメントを重ねた図。会話だけのノートなら、会話を出す。ファイルがなければ、コメントは使えない。 */
export function CommentedDiagram({
  fileName,
  fileSync,
  onOpenFile,
  onOpenThread,
  ...surface
}: CommentedDiagramProps) {
  const seenMessages = useSeenMessages();
  const comments =
    fileName === undefined
      ? undefined
      : toComments({
          ...toAiFields(fileSync.ai),
          canSend: fileSync.isConnected,
          fileName,
          logs: fileSync.commentLogs,
          seenMessages,
          unconfirmed: fileSync.unconfirmed,
        });
  const { diagram } = surface;
  return (
    <LinkedFilesProvider
      fileName={fileName}
      fileSync={fileSync}
      onOpenFile={onOpenFile}
      onOpenThread={onOpenThread}
    >
      {comments !== undefined && toFileKind(diagram) === "chat" ? (
        <CommentedChat {...surface} comments={comments} />
      ) : (
        <CommentSurface {...surface} comments={comments} />
      )}
    </LinkedFilesProvider>
  );
}

/** 会話だけのノート。発言の文に付けたコメントは、ノートと同じように上に重ねる。 */
function CommentedChat({
  comments,
  ...surface
}: Omit<ComponentProps<typeof CommentSurface>, "children" | "comments"> & {
  readonly comments: Comments;
}) {
  const { notes, talk } = splitChatComments(comments);
  return (
    <CommentSurface {...surface} comments={notes}>
      <ChatNote comments={talk} title={surface.diagram.title} />
    </CommentSurface>
  );
}

/** つながっていないあいだは、AI も、まだ渡していないコメントも分からない。 */
function toAiFields(ai: CommentedDiagramProps["fileSync"]["ai"]) {
  return ai === undefined
    ? { ais: [], delayed: [], interrupted: [], reviewDrafts: [] }
    : {
        ais: ai.presence,
        delayed: ai.delayedComments,
        interrupted: ai.interrupted,
        reviewDrafts: ai.reviewDrafts,
      };
}
