/** 同期のサーバー（server）とブラウザのあいだで、.mmd と .md と .html と .diff と .tsv のファイルを同期する決まり。 */
import { z } from "zod";
import { AiActivitySchema, LoadedStepsSchema, NamedStepsSchema } from "./ai-activity.ts";
import { AiCallsSchema, AiLimitChangeSchema, AiRequestSchema } from "./ai-calls.ts";
import {
  CommentImageSchema,
  ImageSaveResultSchema,
  LoadedImageSchema,
  NamedImageSchema,
} from "./comment-images.ts";
import { DelayedMessageSchema, ReviewDraftMessageSchema, unsentFields } from "./unsent-comments.ts";
import { FileWriteRequestSchema, SyncedFileSchema } from "./synced-file.ts";
import { FileLayoutSchema, FolderChangeSchema } from "./folders.ts";
import { ScheduleBoardSchema, ScheduleChangeSchema } from "./schedules.ts";
import {
  AiInstructionsSchema,
  AiNameSchema,
  AnswerKeySchema,
  AnswerPathSchema,
  AnswerTextSchema,
  CommentLinesSchema,
  CommentPathSchema,
  FileRevisionSchema,
  FolderKeySchema,
  FolderPathSchema,
  parseJson,
  StudioStateTextSchema,
  SyncedFileNameSchema,
  TypedFolderSchema,
  WriteFailureSchema,
  type AnswerPath,
  type CommentPath,
  type SyncedFileName,
} from "./values.ts";
import {
  appFields,
  TrashChangeMessageSchema,
  TrashStatusMessageSchema,
  UpdateRequestMessageSchema,
  UpdateStatusMessageSchema,
} from "./setting-messages.ts";
import { ConfirmedThreadSchema, UnconfirmedThreadSchema } from "./unconfirmed-thread.ts";

/** 同期の WebSocket をつなぐ場所。 */
export const fileSyncPath = "/__sagyoba/file-sync";

/** 同期するサーバーが配ったページに付く印（meta の name）。 */
export const fileSyncMetaName = "sagyoba-file-sync";
export const fileSyncMetaTag = `<meta name="${fileSyncMetaName}" content="on" />`;

/** 図に付けたコメント。1行が1つの JSON（形は server/src/modules/guide/domain/ai-guide.ts）。name は、付けた図のファイル。 */
const SyncedCommentsSchema = z
  .object({ name: SyncedFileNameSchema, text: CommentLinesSchema })
  .readonly();
export type SyncedComments = z.infer<typeof SyncedCommentsSchema>;

/** HTML の中で選んだものや書いたものと、表の名前と色を付ける列。ボタンは押してあるか、入力欄は中身、一覧は選んだ項目になる。 */
export const AnswersSchema = z
  .record(
    AnswerKeySchema,
    z.union([z.boolean(), AnswerTextSchema, z.array(AnswerTextSchema).readonly()]),
  )
  .readonly();
export type Answers = z.infer<typeof AnswersSchema>;

const SyncedAnswersSchema = z
  .object({ answers: AnswersSchema, name: SyncedFileNameSchema })
  .readonly();
export type SyncedAnswers = z.infer<typeof SyncedAnswersSchema>;

/** コメントを待っているか、対応している AI。名乗らない AI には、名前がない。 */
const AiPresenceSchema = z
  .object({
    /** 画面から呼んだ AI だけが、対応しているあいだに知らせる。 */
    activity: AiActivitySchema.optional(),
    name: AiNameSchema.optional(),
    state: z.enum(["waiting", "working"]),
  })
  .readonly();
export type AiPresence = z.infer<typeof AiPresenceSchema>;

export type AiRequest = z.infer<typeof AiRequestSchema>;

/** AI を動かすフォルダを選ぶ、許可する、許可を取り消す。選ぶときは、人が入力した場所のまま送る。 */
const AiFolderChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("choose"), folder: TypedFolderSchema }).readonly(),
  z.object({ action: z.enum(["allow", "revoke"]), folder: FolderPathSchema }).readonly(),
]);
export type AiFolderChange = z.infer<typeof AiFolderChangeSchema>;

export type AiCalls = z.infer<typeof AiCallsSchema>;

const aiConnectionFields = {
  ais: z.array(AiPresenceSchema).readonly(),
  calls: AiCallsSchema,
  ...unsentFields,
  /** コメントのたびに、AI へ渡す指示。 */
  instructions: AiInstructionsSchema,
  /** 決まった時刻に AI へ頼む予定と、動かした記録。 */
  schedules: ScheduleBoardSchema,
  unconfirmed: z.array(UnconfirmedThreadSchema).readonly(),
};
const AiConnectionsSchema = z.object(aiConnectionFields).readonly();
export type AiConnections = z.infer<typeof AiConnectionsSchema>;

const SyncedFilesSchema = z
  .object({
    ...aiConnectionFields,
    ...appFields,
    answers: z.array(SyncedAnswersSchema).readonly(),
    comments: z.array(SyncedCommentsSchema).readonly(),
    directory: FolderPathSchema,
    directoryKey: FolderKeySchema,
    files: z.array(SyncedFileSchema).readonly(),
    layout: FileLayoutSchema,
  })
  .readonly();
export type SyncedFiles = z.infer<typeof SyncedFilesSchema>;

const FileWriteResultSchema = z.discriminatedUnion("kind", [
  /** もとの版が違うので、書かなかった。file は今のファイル。 */
  z
    .object({
      file: SyncedFileSchema.optional(),
      kind: z.literal("conflict"),
      name: SyncedFileNameSchema,
    })
    .readonly(),
  z
    .object({
      kind: z.literal("failed"),
      message: WriteFailureSchema,
      name: SyncedFileNameSchema,
    })
    .readonly(),
  z
    .object({
      kind: z.literal("written"),
      name: SyncedFileNameSchema,
      revision: FileRevisionSchema,
    })
    .readonly(),
]);
export type FileWriteResult = z.infer<typeof FileWriteResultSchema>;

const CopySchema = z.object({ from: SyncedFileNameSchema, to: SyncedFileNameSchema }).readonly();
const NamedFileSchema = z.object({ name: SyncedFileNameSchema }).readonly();

/** ブラウザからサーバーへの知らせ。 */
const FileSyncClientMessageSchema = z.discriminatedUnion("type", [
  z.object({ data: AiFolderChangeSchema, type: z.literal("ai-folder") }).readonly(),
  /** 画面から同時に呼べる AI の数を変える。 */
  z.object({ data: AiLimitChangeSchema, type: z.literal("ai-call-limit") }).readonly(),
  /** コメントのたびに AI へ渡す指示を変える。 */
  z
    .object({
      data: z.object({ instructions: AiInstructionsSchema }).readonly(),
      type: z.literal("ai-instructions"),
    })
    .readonly(),
  /** HTML の中で変えたところだけを、前の内容に重ねて保存する。 */
  z.object({ data: SyncedAnswersSchema, type: z.literal("answers") }).readonly(),
  /** AI を起動して、コメントを待たせる。 */
  z.object({ data: AiRequestSchema, type: z.literal("call-ai") }).readonly(),
  /** 人が書いたコメントの行を、ファイルの後ろに足す。 */
  z.object({ data: SyncedCommentsSchema, type: z.literal("comment") }).readonly(),
  /** 人が中身を確かめたので、AI に渡してよい。 */
  z.object({ data: ConfirmedThreadSchema, type: z.literal("confirm-comments") }).readonly(),
  /** 会話を複製するとき、話したことも写す。 */
  z.object({ data: CopySchema, type: z.literal("copy-comments") }).readonly(),
  /** 後で送るコメントを足す、取り消す、すぐに送る。 */
  DelayedMessageSchema,
  /** レビューの下書きを足す、消す、まとめて頼む。 */
  ReviewDraftMessageSchema,
  /** ファイルを消す（ごみ箱のフォルダに移す）。 */
  z.object({ data: NamedFileSchema, type: z.literal("delete") }).readonly(),
  /** 画面から呼んだ AI を止める。 */
  z
    .object({ data: z.object({ name: AiNameSchema }).readonly(), type: z.literal("dismiss-ai") })
    .readonly(),
  /** ファイルかフォルダを動かす、フォルダを作る、消す。 */
  z.object({ data: FolderChangeSchema, type: z.literal("folder") }).readonly(),
  /** 同期を始める。 */
  z.object({ type: z.literal("hello") }).readonly(),
  /** コメントに添えた画像を読む。 */
  z.object({ data: NamedImageSchema, type: z.literal("read-image") }).readonly(),
  z.object({ data: NamedStepsSchema, type: z.literal("read-steps") }).readonly(),
  /** 消したファイルを元に戻すとき、付いていたコメントを全部戻す。人が今書いたものではない。 */
  z.object({ data: SyncedCommentsSchema, type: z.literal("restore-comments") }).readonly(),
  /** コメントに添える画像を、コメントを送る前に保存する。 */
  z.object({ data: CommentImageSchema, type: z.literal("save-image") }).readonly(),
  /** 予定を保存する、消す、今すぐ動かす、止める。 */
  z.object({ data: ScheduleChangeSchema, type: z.literal("schedule") }).readonly(),
  /** 開いている図と選んでいる要素。 */
  z.object({ data: StudioStateTextSchema, type: z.literal("state") }).readonly(),
  /** ごみ箱の様子を読む、空にする、消すまでの日数を変える。 */
  TrashChangeMessageSchema,
  /** 新しい版があるか確かめる、新しい版にする。 */
  UpdateRequestMessageSchema,
  /** ファイルに書く。 */
  z.object({ data: FileWriteRequestSchema, type: z.literal("write") }).readonly(),
]);
export type FileSyncClientMessage = z.infer<typeof FileSyncClientMessageSchema>;

/** サーバーからブラウザへの知らせ。 */
const FileSyncServerMessageSchema = z.discriminatedUnion("type", [
  /** HTML の中で選んだものや書いたものが変わった。 */
  z.object({ data: SyncedAnswersSchema, type: z.literal("answers") }).readonly(),
  /** ファイルの中身が変わった。 */
  z.object({ data: SyncedFileSchema, type: z.literal("changed") }).readonly(),
  /** 図のコメントが変わった。 */
  z.object({ data: SyncedCommentsSchema, type: z.literal("comments") }).readonly(),
  /** 今あるファイルの一覧。 */
  z.object({ data: SyncedFilesSchema, type: z.literal("files") }).readonly(),
  /** フォルダを変えられなかった。 */
  z
    .object({
      data: z.object({ message: WriteFailureSchema }).readonly(),
      type: z.literal("folder-failed"),
    })
    .readonly(),
  /** 読んだ画像。 */
  z.object({ data: LoadedImageSchema, type: z.literal("image") }).readonly(),
  /** 画像を保存した結果。 */
  z.object({ data: ImageSaveResultSchema, type: z.literal("image-saved") }).readonly(),
  /** フォルダか、ファイルの置き場所が変わった。 */
  z.object({ data: FileLayoutSchema, type: z.literal("layout") }).readonly(),
  /** コメントを待っているか、対応している AI と、画面から呼べる AI が変わった。 */
  z.object({ data: AiConnectionsSchema, type: z.literal("presence") }).readonly(),
  /** ファイルがなくなった。 */
  z.object({ data: NamedFileSchema, type: z.literal("removed") }).readonly(),
  /** 読んだ、AI がコメントに応えるまでにしたこと。 */
  z.object({ data: LoadedStepsSchema, type: z.literal("steps") }).readonly(),
  /** ごみ箱の様子。 */
  TrashStatusMessageSchema,
  /** 新しい版があるか確かめた結果か、できなかったこと。 */
  UpdateStatusMessageSchema,
  /** 書いた結果。 */
  z.object({ data: FileWriteResultSchema, type: z.literal("written") }).readonly(),
]);
export type FileSyncServerMessage = z.infer<typeof FileSyncServerMessageSchema>;

/** ファイルの一覧のうち、サーバーの版だけ。 */
const ServerVersionSchema = z.object({
  data: z.object(appFields),
  type: z.literal("files"),
});

const commentSuffix = ".jsonl";
const answerSuffix = ".json";

/** 同期のための内部のファイル（今の選択、コメント、ごみ箱など）を置くフォルダ。 */
export const internalFolder = ".sagyoba";

/** 図のフォルダから見た、コメントのファイルを置くフォルダ。 */
export const commentFolder = `${internalFolder}/comments`;

export function toCommentPath(name: SyncedFileName): CommentPath {
  return CommentPathSchema.parse(`${commentFolder}/${name}${commentSuffix}`);
}

/** コメントのファイルの名前から、図のファイルの名前にする。 */
export function toCommentedFileName(commentFileName: unknown): SyncedFileName | undefined {
  if (typeof commentFileName !== "string" || !commentFileName.endsWith(commentSuffix)) {
    return undefined;
  }
  return SyncedFileNameSchema.safeParse(commentFileName.slice(0, -commentSuffix.length)).data;
}

/** 図のフォルダから見た、HTML の中で選んだものや書いたものを置くフォルダ。 */
export const answerFolder = `${internalFolder}/answers`;

export function toAnswerPath(name: SyncedFileName): AnswerPath {
  return AnswerPathSchema.parse(`${answerFolder}/${name}${answerSuffix}`);
}

/** 選んだものや書いたもののファイルの名前から、HTML のファイルの名前にする。 */
export function toAnsweredFileName(answerFileName: unknown): SyncedFileName | undefined {
  if (typeof answerFileName !== "string" || !answerFileName.endsWith(answerSuffix)) {
    return undefined;
  }
  return SyncedFileNameSchema.safeParse(answerFileName.slice(0, -answerSuffix.length)).data;
}

/** ブラウザから届いた知らせを読む。決まりに合わなければ undefined。 */
export function parseFileSyncClientMessage(text: unknown): FileSyncClientMessage | undefined {
  return FileSyncClientMessageSchema.safeParse(parseJson(text)).data;
}

/** サーバーから届いた知らせを読む。決まりに合わなければ undefined。 */
export function parseFileSyncServerMessage(text: unknown): FileSyncServerMessage | undefined {
  return FileSyncServerMessageSchema.safeParse(parseJson(text)).data;
}

/** 一覧と一緒に届いた、サーバーの版を読む。版が違うと、一覧の形も違って読めないことがあるので、版だけを見る。 */
export function readServerVersion(text: unknown): SyncedFiles["app"]["version"] | undefined {
  return ServerVersionSchema.safeParse(parseJson(text)).data?.data.app.version;
}
