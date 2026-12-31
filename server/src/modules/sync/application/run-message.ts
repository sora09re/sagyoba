import type {
  AiConnections,
  AiFolderChange,
  FileSyncClientMessage,
  FileSyncServerMessage,
} from "#shared/sync-protocol.ts";
import type { LoadedSteps } from "#shared/ai-activity.ts";
import type { FolderChange } from "#shared/folders.ts";
import { WriteFailureSchema } from "#shared/values.ts";
import type { FolderKey, FolderPath, StepsId } from "#shared/values.ts";
import type { AiCalls, InstructionsStore, Resumption, StepsStore } from "../../ai-calls/public.ts";
import type { SavedAnswers } from "../../answers/public.ts";
import type { Comments } from "../../comments/public.ts";
import type { DelayedComments } from "../../delayed-comments/public.ts";
import type { Files } from "../../files/public.ts";
import type { SavedImages } from "../../images/public.ts";
import type { ReviewDrafts } from "../../review-drafts/public.ts";
import type { Schedules } from "../../schedules/public.ts";
import type { Trash } from "../../trash/public.ts";
import type { Updates } from "../../updates/public.ts";

export interface MessageSource {
  readonly answers: SavedAnswers;
  readonly calls: AiCalls;
  readonly comments: Comments;
  readonly delayedComments: DelayedComments;
  readonly directory: FolderPath;
  readonly directoryKey: FolderKey;
  readonly files: Files;
  readonly images: SavedImages;
  readonly instructions: InstructionsStore;
  readonly resumption: Resumption;
  readonly reviewDrafts: ReviewDrafts;
  readonly schedules: Schedules;
  readonly steps: StepsStore;
  readonly trash: Trash;
  /** 開発サーバーでは更新しないので、ない。 */
  readonly updates?: Pick<Updates, "check" | "read" | "readCheck" | "start"> | undefined;
}

/** 待っている AI と、呼べる AI と、AI に渡す指示と、更新の様子。 */
export const readConnections = async ({
  calls,
  comments,
  delayedComments,
  instructions,
  resumption,
  reviewDrafts,
  schedules,
  updates,
}: Pick<
  MessageSource,
  | "calls"
  | "comments"
  | "delayedComments"
  | "instructions"
  | "resumption"
  | "reviewDrafts"
  | "schedules"
  | "updates"
>): Promise<AiConnections> => {
  const [
    ais,
    readCalls,
    readDelayed,
    readInstructions,
    interrupted,
    readReview,
    readSchedules,
    unconfirmed,
  ] = await Promise.all([
    comments.readPresence(),
    calls.read(),
    delayedComments.list(),
    instructions.read(),
    resumption.list(),
    reviewDrafts.list(),
    schedules.read(),
    comments.findUnconfirmed(),
  ]);
  return {
    ais,
    calls: readCalls,
    delayedComments: readDelayed,
    instructions: readInstructions,
    interrupted,
    reviewDrafts: readReview,
    schedules: readSchedules,
    unconfirmed,
    update: updates?.read(),
    updateCheck: updates?.readCheck(),
  };
};

/** AI を動かすフォルダを変える。 */
const changeFolder = async (
  change: AiFolderChange,
  { calls, schedules }: Pick<MessageSource, "calls" | "schedules">,
): Promise<void> => {
  await (change.action === "choose"
    ? calls.choose(change.folder)
    : calls[change.action](change.folder));
  if (change.action === "revoke") {
    schedules.stopIn(change.folder);
  }
};

type CommentChange = Extract<
  FileSyncClientMessage,
  { readonly type: "comment" | "confirm-comments" | "copy-comments" | "restore-comments" }
>;

const isCommentChange = (message: FileSyncClientMessage): message is CommentChange =>
  ["comment", "confirm-comments", "copy-comments", "restore-comments"].includes(message.type);

/** コメントを足す、確かめる、写す、元に戻す。 */
const changeComments = async (message: CommentChange, comments: Comments): Promise<void> => {
  if (message.type === "confirm-comments") {
    await comments.confirm(message.data);
    return;
  }
  if (message.type === "copy-comments") {
    await comments.copy(message.data);
    return;
  }
  // 元に戻すコメントは、人が今書いたものではないので、確かめたことにしない。
  await (message.type === "comment"
    ? comments.appendByPerson(message.data)
    : comments.append(message.data));
};

type ImageRequest = Extract<FileSyncClientMessage, { readonly type: "read-image" | "save-image" }>;

const isImageRequest = (message: FileSyncClientMessage): message is ImageRequest =>
  ["read-image", "save-image"].includes(message.type);

/** コメントに添える画像を保存するか、読む。 */
const runImageRequest = async (
  message: ImageRequest,
  images: SavedImages,
): Promise<FileSyncServerMessage> =>
  message.type === "save-image"
    ? { data: await images.save(message.data), type: "image-saved" }
    : { data: await images.read(message.data.name), type: "image" };

/** 読めなくても、画面が待ち続けないよう、返事をする。 */
const readSteps = async (id: StepsId, store: StepsStore): Promise<LoadedSteps> => {
  try {
    return { id, steps: await store.read(id) };
  } catch {
    return { id };
  }
};

/** 図のフォルダの中のフォルダを変える。できなければ、画面で知らせられるよう、理由を返す。 */
const changeFolderTree = async (
  change: FolderChange,
  files: Files,
): Promise<FileSyncServerMessage> => {
  try {
    await files.changeFolder(change);
    return { data: await files.readLayout(), type: "layout" };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { data: { message: WriteFailureSchema.parse(reason) }, type: "folder-failed" };
  }
};

type UnsentChange = Extract<
  FileSyncClientMessage,
  { readonly type: "delayed-comment" | "review-draft" }
>;

const isUnsentChange = (message: FileSyncClientMessage): message is UnsentChange =>
  ["delayed-comment", "review-draft"].includes(message.type);

/** まだ AI に渡していない、後で送るコメントと、レビューの下書きを変える。 */
const changeUnsent = async (
  message: UnsentChange,
  { delayedComments, reviewDrafts }: Pick<MessageSource, "delayedComments" | "reviewDrafts">,
): Promise<void> => {
  await (message.type === "delayed-comment"
    ? delayedComments.change(message.data)
    : reviewDrafts.change(message.data));
};

type AppChange = Extract<
  FileSyncClientMessage,
  { readonly type: "ai-call-limit" | "check-update" | "resume-ai" | "update" }
>;

const isAppChange = (message: FileSyncClientMessage): message is AppChange =>
  ["ai-call-limit", "check-update", "resume-ai", "update"].includes(message.type);

/** 同時に呼べる数を変えるか、止まった作業を再開するか、新しい版を探すか、Sagyoba を新しい版にする。 */
const changeApp = async (
  message: AppChange,
  { calls, resumption, updates }: Pick<MessageSource, "calls" | "resumption" | "updates">,
): Promise<void> => {
  if (message.type === "update") {
    updates?.start();
    return;
  }
  if (message.type === "check-update") {
    updates?.check();
    return;
  }
  await (message.type === "resume-ai"
    ? resumption.resume(message.data)
    : calls.changeLimit(message.data.limit));
};

/** 返事のいらない知らせ。 */
const runTask = async (
  message: Exclude<
    FileSyncClientMessage,
    | CommentChange
    | AppChange
    | ImageRequest
    | {
        readonly type: "folder" | "hello" | "read-steps" | "trash" | "write";
      }
  >,
  source: MessageSource,
): Promise<void> => {
  if (isUnsentChange(message)) {
    await changeUnsent(message, source);
    return;
  }
  const { answers, calls, files, instructions, schedules } = source;
  switch (message.type) {
    case "ai-folder": {
      await changeFolder(message.data, { calls, schedules });
      break;
    }
    case "ai-instructions": {
      await instructions.write(message.data.instructions);
      break;
    }
    case "answers": {
      await answers.merge(message.data);
      break;
    }
    case "call-ai": {
      // 帰すまで終わらない。
      await calls.call(message.data);
      break;
    }
    case "delete": {
      await files.moveToTrash(message.data.name);
      break;
    }
    case "dismiss-ai": {
      calls.dismiss(message.data.name);
      break;
    }
    case "schedule": {
      await schedules.change(message.data);
      break;
    }
    case "state": {
      await files.writeState(message.data);
      break;
    }
    // no default
  }
};

/** ブラウザから届いた知らせのとおりに動き、返事があれば返す。 */
export const runMessage = async (
  message: FileSyncClientMessage,
  source: MessageSource,
): Promise<FileSyncServerMessage | undefined> => {
  if (message.type === "hello") {
    const { directory, directoryKey } = source;
    const [connections, files, comments, answers, layout] = await Promise.all([
      readConnections(source),
      source.files.list(),
      source.comments.list(),
      source.answers.list(),
      source.files.readLayout(),
    ]);
    return {
      data: { ...connections, answers, comments, directory, directoryKey, files, layout },
      type: "files",
    };
  }
  if (message.type === "write") {
    return { data: await source.files.write(message.data), type: "written" };
  }
  if (message.type === "folder") {
    return await changeFolderTree(message.data, source.files);
  }
  if (message.type === "trash") {
    return { data: await source.trash.change(message.data), type: "trash" };
  }
  if (isAppChange(message)) {
    await changeApp(message, source);
    return { data: await readConnections(source), type: "presence" };
  }
  if (message.type === "read-steps") {
    return { data: await readSteps(message.data.id, source.steps), type: "steps" };
  }
  if (isImageRequest(message)) {
    return await runImageRequest(message, source.images);
  }
  if (isCommentChange(message)) {
    await changeComments(message, source.comments);
    return undefined;
  }
  await runTask(message, source);
  // 押したスイッチなどが、次の確認を待たずに変わるようにする。
  return ["delayed-comment", "review-draft", "schedule"].includes(message.type)
    ? { data: await readConnections(source), type: "presence" }
    : undefined;
};
