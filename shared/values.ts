import { z } from "zod";

/**
 * 画面とサーバーがやり取りする値の型。
 * ただの string や number のままだと、ファイルの名前と中身のような別の値を取り違えても、型の検査で気づけない。
 * 外から届いた値は、ここの schema で確かめてから使う。
 */

// 配布するコマンドのページは、文字からコードを作ること（eval）を禁じている。zod にも、試させない。
z.config({ jitless: true });

/** 同期するファイルの名前。フォルダの外を指す名前や、隠しファイルは受け付けない。 */
export const SyncedFileNameSchema = z
  .string()
  .max(120)
  .regex(/^[^./\\\0][^/\\\0]*\.(?:diff|html|md|mmd|tsv)$/u)
  .brand<"SyncedFileName">();
export type SyncedFileName = z.infer<typeof SyncedFileNameSchema>;

/** 図、ノート、HTML、差分、表のファイルの中身。 */
export const FileTextSchema = z.string().brand<"FileText">();
export type FileText = z.infer<typeof FileTextSchema>;

/** ファイルの中身から決まる版。同じ中身なら同じ値になる。 */
export const FileRevisionSchema = z.string().min(1).brand<"FileRevision">();
export type FileRevision = z.infer<typeof FileRevisionSchema>;

/** ファイルに書けなかった理由。 */
export const WriteFailureSchema = z.string().brand<"WriteFailure">();

/** この PC にあるフォルダの場所。 */
export const FolderPathSchema = z.string().min(1).max(4096).brand<"FolderPath">();
export type FolderPath = z.infer<typeof FolderPathSchema>;

/** 人が入力したフォルダの場所。あるかどうかは、まだ確かめていない。 */
export const TypedFolderSchema = z.string().max(4096).brand<"TypedFolder">();
export type TypedFolder = z.infer<typeof TypedFolderSchema>;

/** Sagyoba の版。試しに配る版（1.0.0-beta.1 など）は、更新の相手にしない。 */
export const AppVersionSchema = z
  .string()
  .max(40)
  .regex(/^\d+\.\d+\.\d+$/u)
  .brand<"AppVersion">();
export type AppVersion = z.infer<typeof AppVersionSchema>;

/** 図のフォルダを見分ける短い文字。ブラウザが、フォルダごとに図を分けて覚えるのに使う。 */
export const FolderKeySchema = z.string().min(1).brand<"FolderKey">();
export type FolderKey = z.infer<typeof FolderKeySchema>;

/** HTML の中の、ボタンや入力欄1つを指す名前。 */
export const AnswerKeySchema = z.string().min(1).max(500).brand<"AnswerKey">();
export type AnswerKey = z.infer<typeof AnswerKeySchema>;

/** 入力欄に書いた文か、選んだ項目の値。 */
export const AnswerTextSchema = z.string().brand<"AnswerText">();

/** コメントに添えた画像やファイルの名前。フォルダの外を指す名前や、プログラムを書ける SVG と HTML は受け付けない。 */
export const ImageNameSchema = z
  .string()
  .regex(/^[\w-]{1,64}\.(?:csv|gif|jpg|json|jsonl|log|md|pdf|png|toml|tsv|txt|webp|xml|yaml|yml)$/u)
  .brand<"ImageName">();
export type ImageName = z.infer<typeof ImageNameSchema>;

/** AI がコメントに応えるまでにしたことを残した、ファイルの名前になる ID。 */
export const StepsIdSchema = z
  .string()
  .regex(/^[\w-]{1,64}$/u)
  .brand<"StepsId">();
export type StepsId = z.infer<typeof StepsIdSchema>;

/** AI がしたことの数。 */
export const StepCountSchema = z.int().min(1).brand<"StepCount">();
export type StepCount = z.infer<typeof StepCountSchema>;

/** 添えられる画像やファイル1つの大きさの上限（MB）。base64 にすると約1.3倍になり、画面から届く知らせの上限（16 MB）に収まる。 */
export const maxImageMegabytes = 10;

/** 添えた画像やファイルの中身。base64 で表す。 */
export const ImageContentSchema = z
  .string()
  .min(1)
  .max(Math.ceil((maxImageMegabytes * 1024 * 1024) / 3) * 4)
  .brand<"ImageContent">();
export type ImageContent = z.infer<typeof ImageContentSchema>;

/** 図のフォルダから見た、コメントに添えた画像の場所。 */
export const ImagePathSchema = z.string().brand<"ImagePath">();
export type ImagePath = z.infer<typeof ImagePathSchema>;

/** コメントのファイルの行。1行が1つの JSON。 */
export const CommentLinesSchema = z.string().brand<"CommentLines">();
export type CommentLines = z.infer<typeof CommentLinesSchema>;

/** 図のフォルダから見た、コメントのファイルの場所。 */
export const CommentPathSchema = z.string().brand<"CommentPath">();
export type CommentPath = z.infer<typeof CommentPathSchema>;

/** 図のフォルダから見た、HTML の中で選んだものや書いたもののファイルの場所。 */
export const AnswerPathSchema = z.string().brand<"AnswerPath">();
export type AnswerPath = z.infer<typeof AnswerPathSchema>;

/**
 * 会話と、その中の発言を指す ID。会話の ID は、はじめの発言の ID と同じになる。
 * 画面に出さずに AI に渡すので、文を隠せないよう、短い英数字だけにする。
 */
export const CommentIdSchema = z
  .string()
  .regex(/^[\w-]{1,64}$/u)
  .brand<"CommentId">();
export type CommentId = z.infer<typeof CommentIdSchema>;

/** 発言の文。前後の空白は除く。 */
export const CommentTextSchema = z.string().trim().min(1).brand<"CommentText">();
export type CommentText = z.infer<typeof CommentTextSchema>;

/**
 * AI が返事に添える、人の次の一言の候補。入力欄に入れると人の言葉として送れるので、
 * 文を隠せる見えない文字があるものや、入力欄で見渡せない長さのものは受け付けない。
 */
export const SuggestionSchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^\P{C}+$/u)
  .brand<"Suggestion">();
export type Suggestion = z.infer<typeof SuggestionSchema>;

/** 見えない文字を番号にした、人や AI に見せる文。 */
export const ShownTextSchema = z.string().brand<"ShownText">();
export type ShownText = z.infer<typeof ShownTextSchema>;

/** コメントの行やファイルを書いた時刻。 */
export const WrittenAtSchema = z
  .string()
  .refine((text) => !Number.isNaN(Date.parse(text)))
  .brand<"WrittenAt">();
export type WrittenAt = z.infer<typeof WrittenAtSchema>;

/** リアクションの絵文字。長い文を絵文字として並べないよう、短いものだけを受け付ける。 */
export const EmojiSchema = z
  .string()
  .regex(/^\p{Emoji}[^\s\w]{0,15}$/u)
  .brand<"Emoji">();
export type Emoji = z.infer<typeof EmojiSchema>;

/** 図の箱やグループの、ファイルに書いた名前。 */
export const ElementNameSchema = z.string().brand<"ElementName">();

/** 図の線に書いた文字。 */
export const LinkLabelSchema = z.string().brand<"LinkLabel">();

/** コメントを付けた、ノートの中の文。 */
export const QuoteSchema = z.string().brand<"Quote">();

/** コメントを付けた文の、すぐ前か後ろの文。 */
export const QuoteContextSchema = z.string().brand<"QuoteContext">();

/** コメントのファイルの、何行目か。 */
export const LineNumberSchema = z.int().min(1).brand<"LineNumber">();
export type LineNumber = z.infer<typeof LineNumberSchema>;

/** AI の名前。画面に出せる長さにする。 */
export const AiNameSchema = z
  .string()
  .trim()
  .min(1)
  .transform((name) => name.slice(0, 40))
  .brand<"AiName">();
export type AiName = z.infer<typeof AiNameSchema>;

/** AI がしていることの中身。ファイルの名前、コマンド、話した言葉など。後で見返せるよう、言葉は長めに残す。 */
export const AiActivityDetailSchema = z
  .string()
  .transform((text) => text.replaceAll(/\s+/gu, " ").trim().slice(0, 1000))
  .pipe(z.string().min(1))
  .brand<"AiActivityDetail">();

/** AI のモデルの名前。コマンドの引数に渡すので、「-」で始まる名前は受け付けない。 */
export const AiModelSchema = z
  .string()
  .trim()
  .max(100)
  .regex(/^[A-Za-z0-9][\w.:/@[\]-]*$/u)
  .brand<"AiModel">();
export type AiModel = z.infer<typeof AiModelSchema>;

/** AI がどれだけ考えてから答えるか。使えるものはモデルごとに違い、新しいモデルで増える。 */
export const AiEffortSchema = z
  .string()
  .max(30)
  .regex(/^[a-z]+$/u)
  .brand<"AiEffort">();
export type AiEffort = z.infer<typeof AiEffortSchema>;

/** コメントのたびに AI へ渡す指示。なければ空になる。 */
export const AiInstructionsSchema = z.string().trim().max(10_000).brand<"AiInstructions">();
export type AiInstructions = z.infer<typeof AiInstructionsSchema>;

/** 開いている図と選んでいる要素を表す JSON。AI が state.json で読む。 */
export const StudioStateTextSchema = z.string().brand<"StudioStateText">();
export type StudioStateText = z.infer<typeof StudioStateTextSchema>;

/** 読めなければ、書いていないものとみなす欄。 */
export function orMissing<Schema extends z.ZodType>(schema: Schema) {
  return z
    .unknown()
    .optional()
    .transform((value) => schema.safeParse(value).data);
}

/** JSON として読む。読めなければ undefined。 */
export function parseJson(text: unknown): unknown {
  if (typeof text !== "string") return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** 起動のたびに作る合言葉。知っている画面だけが、同期のサーバーにつなげる。 */
export const SyncKeySchema = z
  .string()
  .regex(/^[\w-]{43}$/u)
  .brand<"SyncKey">();
export type SyncKey = z.infer<typeof SyncKeySchema>;

/** WebSocket の副プロトコルの名前。 */
const SyncSubprotocolSchema = z.string().brand<"SyncSubprotocol">();
type SyncSubprotocol = z.infer<typeof SyncSubprotocolSchema>;

/** URL の # から後ろ。 */
const UrlHashSchema = z.string().brand<"UrlHash">();
export type UrlHash = z.infer<typeof UrlHashSchema>;

const syncKeyHashPrefix = "#key=";

/** 合言葉を URL の # の後ろに書く。# の後ろは通信に載らない。 */
export const toSyncKeyHash = (key: SyncKey): UrlHash =>
  UrlHashSchema.parse(`${syncKeyHashPrefix}${key}`);

/** URL の # の後ろから合言葉を読む。なければ undefined。 */
export const readSyncKeyHash = (hash: unknown): SyncKey | undefined =>
  typeof hash === "string" && hash.startsWith(syncKeyHashPrefix)
    ? SyncKeySchema.safeParse(hash.slice(syncKeyHashPrefix.length)).data
    : undefined;

/** ブラウザの WebSocket はヘッダーを足せないので、合言葉を副プロトコルの名前にして渡す。 */
export const toSyncSubprotocol = (key: SyncKey): SyncSubprotocol =>
  SyncSubprotocolSchema.parse(`sagyoba.${key}`);
