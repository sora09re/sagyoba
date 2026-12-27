import type { AiConnections } from "#shared/sync-protocol.ts";
import {
  fileSyncMetaName,
  fileSyncPath,
  parseFileSyncServerMessage,
  readServerVersion,
  type FileSyncClientMessage,
  type FileSyncServerMessage,
  type FileWriteResult,
  type AiCalls,
  type AiFolderChange,
  type AiRequest,
  type SyncedAnswers,
  type SyncedComments,
  type SyncedFiles,
} from "#shared/sync-protocol.ts";
import type { FileWriteRequest, SyncedFile } from "#shared/synced-file.ts";
import type { DelayedCommentChange } from "#shared/delayed-comments.ts";
import type { FileLayout, FolderChange } from "#shared/folders.ts";
import type { ScheduleChange } from "#shared/schedules.ts";
import type { ConfirmedThread } from "#shared/unconfirmed-thread.ts";
import type { TrashChange } from "#shared/trash.ts";
import { receiveTrashStatus } from "./trash-status";
import { createExchanges } from "./exchanges";
import { readSyncKey } from "./sync-key-storage";
import { toSyncSubprotocol } from "#shared/values.ts";
import type {
  AiInstructions,
  AiName,
  CommentLines,
  StudioStateText,
  SyncedFileName,
} from "#shared/values.ts";

type FileSyncHandlers = {
  readonly onAnswers: (answers: SyncedAnswers) => void;
  readonly onChanged: (file: SyncedFile) => void;
  readonly onComments: (comments: SyncedComments) => void;
  readonly onDisconnected: () => void;
  readonly onFiles: (files: SyncedFiles) => void;
  /** フォルダを変えられなかった。 */
  readonly onFolderFailed: (failure: { readonly message: string }) => void;
  readonly onLayout: (layout: FileLayout) => void;
  readonly onPresence: (connections: AiConnections) => void;
  readonly onRemoved: (file: { readonly name: SyncedFileName }) => void;
  readonly onWritten: (result: FileWriteResult) => void;
};

const reconnectMilliseconds = 1000;
let currentSocket: WebSocket | undefined;
/** この画面を配ったサーバーの版。 */
let pageVersion: SyncedFiles["app"]["version"] | undefined;
const { images, steps, updates } = createExchanges(sendMessage);

/** コメントに添えた画像を読む、保存する。 */
export const { load: loadImage, save: saveImage } = images;

/** AI がコメントに応えるまでにしたことを読む。 */
export const { load: loadSteps } = steps;

/** 新しい版があるか確かめる、新しい版にする。 */
export const { request: sendUpdateRequest } = updates;

/**
 * 同期のサーバーにつなぐ。切れたら、つながるまで試し続ける。返した関数で切る。
 * 同期しないサーバーが配ったページ（同期の印がない）では、何もしない。
 */
export function connectFileSync(handlers: FileSyncHandlers): () => void {
  if (document.querySelector(`meta[name="${fileSyncMetaName}"]`) === null) return () => {};

  const abort = new AbortController();
  const { signal } = abort;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const handleMessage = ({ data }: MessageEvent<string>) => {
    const message = parseFileSyncServerMessage(data);
    // 別の版で起動し直していたら、画面もその版のものにする。
    if ((message === undefined || message.type === "files") && isFromOtherVersion(data)) {
      window.location.reload();
      return;
    }
    if (message === undefined) return;
    if (isReply(message)) receiveReply(message);
    else if (message.type === "layout") handlers.onLayout(message.data);
    else if (message.type === "folder-failed") handlers.onFolderFailed(message.data);
    else receive(message, handlers);
  };
  const open = () => {
    // 起動し直すと合言葉が変わる。新しい URL を開いたタブが残したものを使えるよう、毎回読む。
    const key = readSyncKey();
    const socket = new WebSocket(
      `ws://${window.location.host}${fileSyncPath}`,
      key === undefined ? [] : [toSyncSubprotocol(key)],
    );
    currentSocket = socket;
    socket.addEventListener("open", sendHello, { signal });
    socket.addEventListener("message", handleMessage, { signal });
    socket.addEventListener("close", handleClose, { signal });
  };
  const handleClose = () => {
    images.disconnect();
    updates.disconnect();
    handlers.onDisconnected();
    timer = setTimeout(open, reconnectMilliseconds);
  };
  open();

  return () => {
    abort.abort();
    clearTimeout(timer);
    currentSocket?.close();
    currentSocket = undefined;
  };
}

/** はじめに届いた版を、この画面の版として覚える。 */
function isFromOtherVersion(data: string): boolean {
  const version = readServerVersion(data);
  pageVersion ??= version;
  return version !== undefined && version !== pageVersion;
}

type Reply = Extract<
  FileSyncServerMessage,
  { readonly type: "image" | "image-saved" | "steps" | "trash" | "update" }
>;

/** この画面が頼んだことへの返事か。 */
const isReply = (message: FileSyncServerMessage): message is Reply =>
  ["image", "image-saved", "steps", "trash", "update"].includes(message.type);

function receiveReply(message: Reply): void {
  switch (message.type) {
    case "image": {
      images.receive(message.data);
      break;
    }
    case "image-saved": {
      images.finishSaving(message.data);
      break;
    }
    case "steps": {
      steps.receive(message.data.id, message.data.steps);
      break;
    }
    case "trash": {
      receiveTrashStatus(message.data);
      break;
    }
    case "update": {
      updates.receive(message.data);
      break;
    }
  }
}

function receive(
  message: Exclude<FileSyncServerMessage, Reply | { readonly type: "folder-failed" | "layout" }>,
  handlers: FileSyncHandlers,
): void {
  switch (message.type) {
    case "answers": {
      handlers.onAnswers(message.data);
      break;
    }
    case "changed": {
      handlers.onChanged(message.data);
      break;
    }
    case "comments": {
      handlers.onComments(message.data);
      break;
    }
    case "files": {
      handlers.onFiles(message.data);
      break;
    }
    case "presence": {
      handlers.onPresence(message.data);
      break;
    }
    case "removed": {
      handlers.onRemoved(message.data);
      break;
    }
    case "written": {
      handlers.onWritten(message.data);
      break;
    }
  }
}

/** つながっていなければ、送らずに false を返す。 */
function sendMessage(message: FileSyncClientMessage): boolean {
  if (currentSocket?.readyState !== WebSocket.OPEN) return false;
  currentSocket.send(JSON.stringify(message));
  return true;
}

function sendHello(): void {
  sendMessage({ type: "hello" });
  images.reconnect();
  steps.reconnect();
}

export function sendFileWrite(request: FileWriteRequest): void {
  sendMessage({ data: request, type: "write" });
}

export function sendFileDelete(name: SyncedFileName): void {
  sendMessage({ data: { name }, type: "delete" });
}

/** ファイルかフォルダを動かす、フォルダを作る、消す。 */
export function sendFolderChange(change: FolderChange): void {
  sendMessage({ data: change, type: "folder" });
}

/** AI を起動して、コメントを待たせる。 */
export function sendAiCall(request: AiRequest): void {
  sendMessage({ data: request, type: "call-ai" });
}

/** AI を動かすフォルダを選ぶ、許可する、許可を取り消す。 */
export function sendAiFolderChange(change: AiFolderChange): void {
  sendMessage({ data: change, type: "ai-folder" });
}

/** 画面から同時に呼べる AI の数を変える。 */
export function sendAiCallLimit(limit: AiCalls["limit"]): void {
  sendMessage({ data: { limit }, type: "ai-call-limit" });
}

/** コメントのたびに AI へ渡す指示を変える。 */
export function sendAiInstructions(instructions: AiInstructions): void {
  sendMessage({ data: { instructions }, type: "ai-instructions" });
}

/** ごみ箱の様子を読む、空にする、消すまでの日数を変える。 */
export function sendTrashChange(change: TrashChange): void {
  sendMessage({ data: change, type: "trash" });
}

/** レビューの下書きを足す、消す、まとめて頼む。 */
export function sendReviewDraftChange(
  change: Extract<FileSyncClientMessage, { readonly type: "review-draft" }>["data"],
): void {
  sendMessage({ data: change, type: "review-draft" });
}

/** 後で送るコメントを足す、取り消す、すぐに送る。 */
export function sendDelayedCommentChange(change: DelayedCommentChange): void {
  sendMessage({ data: change, type: "delayed-comment" });
}

/** 決まった時刻に AI へ頼む予定を保存する、消す、今すぐ動かす、止める。 */
export function sendScheduleChange(change: ScheduleChange): void {
  sendMessage({ data: change, type: "schedule" });
}

/** 画面から呼んだ AI を止める。 */
export function sendAiDismissal(name: AiName): void {
  sendMessage({ data: { name }, type: "dismiss-ai" });
}

/** 図のコメントのファイルの後ろに、行を足す。 */
export function sendCommentLines(name: SyncedFileName, text: CommentLines): void {
  sendMessage({ data: { name, text }, type: "comment" });
}

/** 中身を確かめたので、AI に渡してよいと伝える。 */
export function sendCommentConfirmation(thread: ConfirmedThread): void {
  sendMessage({ data: thread, type: "confirm-comments" });
}

/** 会話を複製するとき、話したことも写す。 */
export function sendCommentCopy(from: SyncedFileName, to: SyncedFileName): void {
  sendMessage({ data: { from, to }, type: "copy-comments" });
}

/** 消したファイルを元に戻すとき、付いていたコメントも戻す。 */
export function sendRestoredComments(comments: SyncedComments): void {
  sendMessage({ data: comments, type: "restore-comments" });
}

/** HTML の中で変えたところを残す。送れたかどうかを返す。 */
export function sendAnswers(answers: SyncedAnswers): boolean {
  return sendMessage({ data: answers, type: "answers" });
}

/** 開いている図と選んでいる要素を知らせる。 */
export function sendStudioState(stateText: StudioStateText): void {
  sendMessage({ data: stateText, type: "state" });
}
