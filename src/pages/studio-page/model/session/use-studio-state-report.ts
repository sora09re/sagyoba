import { useEffect } from "react";
import { parseCommentLog } from "#shared/comment-log.ts";
import { toFileKind, type StudioFile } from "../../../../entities/flowchart";
import { toCommentPath } from "#shared/sync-protocol.ts";
import {
  StudioStateTextSchema,
  type CommentId,
  type CommentLines,
  type CommentPath,
  type SyncedFileName,
} from "#shared/values.ts";
import { toDiagramElements } from "../workspace/diagram-elements";
import type { PaneSelection } from "../studio-tools/use-pane-selection";
import { toReportedSelection, type ReportedSelection } from "../studio-tools/reported-selection";
import { findCurrentThread } from "../comments/current-thread";
import { readLog, type CommentLogs } from "../file-sync/comment-log-store";
import { sendStudioState } from "../file-sync/file-sync-transport";

type ReportedElement = { readonly id: string; readonly label: string };

/** AI が「これ」「ここ」を読むための、開いている図と選んでいる要素。 */
type StudioState = {
  /** コメントのファイルの場所と、開いている会話の ID。 */
  readonly comments:
    | { readonly file: CommentPath; readonly open: CommentId | undefined }
    | undefined;
  /** 開いているファイルの名前。 */
  readonly file: SyncedFileName | undefined;
  /** 図のフォルダから見た、開いているファイルの場所。 */
  readonly path: string | undefined;
  readonly selected: {
    readonly edges: readonly (ReportedElement & { readonly from: string; readonly to: string })[];
    readonly groups: readonly ReportedElement[];
    readonly nodes: readonly ReportedElement[];
  };
  readonly title: string | undefined;
};

type StudioStateReportInput = {
  readonly commentLogs: CommentLogs;
  readonly diagram: StudioFile | undefined;
  readonly file: SyncedFileName | undefined;
  readonly isConnected: boolean;
  /** 図のフォルダから見た、ファイルの場所。 */
  readonly path: string | undefined;
  readonly selected: PaneSelection;
};

/**
 * 開いている図と選んでいる要素を、サーバーに知らせる（AI が state.json で読む）。
 * 画面をいくつか開いているときも、左右に並べているときも、最後に操作したほうのものになる。
 */
export function useStudioStateReport({ isConnected, ...input }: StudioStateReportInput): void {
  const stateText = JSON.stringify(toStudioState(input));

  useEffect(() => {
    const send = () => {
      if (isConnected && document.visibilityState === "visible")
        sendStudioState(StudioStateTextSchema.parse(stateText));
    };
    send();
    window.addEventListener("focus", send);
    return () => {
      window.removeEventListener("focus", send);
    };
  }, [isConnected, stateText]);
}

function toStudioState({
  commentLogs,
  diagram,
  file,
  path,
  selected,
}: Omit<StudioStateReportInput, "isConnected">): StudioState {
  return {
    comments:
      file === undefined
        ? undefined
        : {
            file: toCommentPath(file),
            open: toOpenThreadId(diagram, selected, readLog(commentLogs, file)),
          },
    file,
    path,
    selected:
      diagram === undefined
        ? { edges: [], groups: [], nodes: [] }
        : toSelectedElements(diagram, toReportedSelection(diagram, selected)),
    title: diagram?.title,
  };
}

/** 開いている会話。会話だけのノートで、発言のコメントを開いていなければ、今話している会話。 */
function toOpenThreadId(
  diagram: StudioFile | undefined,
  { commentView }: PaneSelection,
  log: CommentLines,
): CommentId | undefined {
  if (commentView.kind === "thread") return commentView.id;
  return diagram !== undefined && toFileKind(diagram) === "chat"
    ? findCurrentThread(parseCommentLog(log).threads)?.id
    : undefined;
}

function toSelectedElements(
  diagram: StudioFile,
  { edgeIds, groupIds, nodeIds }: ReportedSelection,
): StudioState["selected"] {
  const { boxes, groups, links } = toDiagramElements(diagram);
  return {
    edges: links.filter((link) => edgeIds.includes(link.id)),
    groups: groups
      .filter((group) => groupIds.includes(group.id))
      .map(({ label, name }) => ({ id: name, label })),
    nodes: boxes
      .filter((box) => nodeIds.includes(box.id))
      .map(({ label, name }) => ({ id: name, label })),
  };
}
