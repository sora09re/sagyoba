import { toFileKind } from "../../../entities/studio-file";
import { t } from "../../../shared/lib/i18n";
import { alertReply } from "../model/comments/reply-alerts";
import { markMessagesSeen, useSeenMessages } from "../model/comments/seen-messages";
import { toUnreadMessages, type UnreadMessage } from "../model/comments/unread-messages";
import { useNewReplies } from "../model/comments/use-new-replies";
import { toFileName } from "../model/file-sync/file-identity";
import type { StudioPane } from "../model/studio-tools/use-studio-pane";
import { toAuthorName } from "./comments/author-name";
import { useSchedules } from "./schedules/use-schedules";
import { isTouchScreen } from "../../../shared/ui/layout";

/** 全部のファイルに届いた AI の返事を集め、届いたら知らせ、押されたら会話を開く。AI のスケジュール実行が終わったことも知らせる。 */
export function useNotifications(
  { main, side }: { readonly main: StudioPane; readonly side: StudioPane },
  onSelectFile: (id: string) => void,
) {
  const { ai, commentLogs, commentLogStore, listedFiles, runArrivals, unconfirmed } =
    main.filesState.fileSync;
  const schedules = useSchedules(ai?.schedules, runArrivals);
  const seenMessages = useSeenMessages();
  const unread = toUnreadMessages(commentLogs, seenMessages);
  const findDiagram = (fileName: UnreadMessage["fileName"]) =>
    listedFiles.find(({ id }) => toFileName(id) === fileName);
  // 消したファイルのコメントは、開けないので出さない。
  const messages = unread.flatMap((message) => {
    const diagram = findDiagram(message.fileName);
    return diagram === undefined ? [] : [{ ...message, title: diagram.title }];
  });

  const held = unconfirmed.flatMap(({ name, thread }) => {
    const diagram = findDiagram(name);
    return diagram === undefined
      ? []
      : [{ fileName: name, threadId: thread, title: diagram.title }];
  });

  const open = ({ fileName, threadId }: Pick<UnreadMessage, "fileName" | "threadId">) => {
    const id = findDiagram(fileName)?.id;
    if (id === undefined) return;
    // もう左右のどちらかで開いていれば、そこで会話を開く。なければ、左で開いたときに出す。
    const isInSide = id === side.filesState.selectedStudioFile?.id;
    (isInSide ? side : main).selected.requestThread(id, threadId, isTouchScreen());
    if (!isInSide && id !== main.filesState.selectedStudioFile?.id) onSelectFile(id);
  };

  useNewReplies(commentLogStore, (replies) => {
    const reply = replies.find((arrived) => ![main, side].some((pane) => isReading(pane, arrived)));
    if (reply === undefined) return;
    const title = findDiagram(reply.fileName)?.title;
    if (title === undefined) return;
    alertReply({
      body: reply.message.text.slice(0, 200),
      onOpen: () => {
        open(reply);
      },
      tag: reply.key,
      title: t("{0} から返信: {1}", toAuthorName(reply.message), title),
    });
  });

  return {
    held,
    messages,
    open,
    readAll: () => {
      markMessagesSeen(messages.map(({ key }) => key));
    },
    schedules,
  };
}

/** 画面に出ている会話に届いた返事か。その場で読めるので、知らせない。 */
function isReading(
  { filesState: { fileSync, selectedStudioFile }, selected: { commentView } }: StudioPane,
  { fileName, isChatComment, threadId }: UnreadMessage,
): boolean {
  if (document.visibilityState !== "visible") return false;
  if (selectedStudioFile === undefined || fileSync.fileName !== fileName) return false;
  return (
    (toFileKind(selectedStudioFile) === "chat" && !isChatComment) ||
    (commentView.kind === "thread" && commentView.id === threadId)
  );
}
