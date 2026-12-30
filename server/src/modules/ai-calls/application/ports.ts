import type { AiActivity, AiSteps } from "#shared/ai-activity.ts";
import type { AiCallLimit, AiKind, AiSettings } from "#shared/ai-settings.ts";
import type { AiCalls } from "#shared/sync-protocol.ts";
import type {
  AiInstructions,
  AiName,
  CommentId,
  FolderPath,
  StepsId,
  SyncedFileName,
  TypedFolder,
} from "#shared/values.ts";
import type { AiPrompt, AiRun, AiSession } from "../domain/ai-run.ts";

export interface AiRunOptions {
  /** AI を動かすフォルダ。 */
  readonly folder: FolderPath;
  /** AI がすることを変えるたびに呼ぶ。 */
  readonly onActivity: (activity: AiActivity) => void;
  /** AI との会話が始まったら呼ぶ。途中で止まっても、番号が分かるようにする。 */
  readonly onSession?: (session: AiSession) => void;
  readonly prompt: AiPrompt;
  readonly session: AiSession | undefined;
  readonly settings: AiSettings;
  readonly signal: AbortSignal;
}

export interface AiRunner {
  /** この PC に入っている AI。 */
  readonly kinds: readonly AiKind[];
  /** 選べるモデルの候補。 */
  readonly readModels: () => Promise<AiCalls["models"]>;
  /** AI を1回動かし、終わるまで待つ。動かせなかったときも、止まらずに理由を返す。 */
  readonly run: (kind: AiKind, options: AiRunOptions) => Promise<AiRun>;
}

/** AI を動かすフォルダと、確認なしで動かす許可。 */
export interface AiFolders {
  readonly allow: (folder: FolderPath) => Promise<void>;
  readonly choose: (folder: FolderPath) => Promise<void>;
  /** 入力された場所を、実際のフォルダにする。フォルダでなければ undefined。 */
  readonly findFolder: (input: TypedFolder) => Promise<FolderPath | undefined>;
  readonly readAllowed: () => Promise<readonly FolderPath[]>;
  /** 選んだフォルダ。選んでいなければ、Sagyoba を起動したフォルダ。 */
  readonly readChosen: () => Promise<FolderPath>;
  readonly revoke: (folder: FolderPath) => Promise<void>;
}

/** 画面から同時に呼べる AI の数。この PC の、どのフォルダでも同じ。 */
export interface CallLimitStore {
  readonly read: () => Promise<AiCallLimit>;
  readonly write: (limit: AiCallLimit) => Promise<void>;
}

/** コメントのたびに AI へ渡す指示。図のフォルダごとに覚える。 */
export interface InstructionsStore {
  readonly read: () => Promise<AiInstructions>;
  readonly write: (instructions: AiInstructions) => Promise<void>;
}

/** AI がコメントに応えるまでにしたこと。コメントのファイルが大きくならないよう、別に置く。 */
export interface StepsStore {
  /** なければ undefined。 */
  readonly read: (id: StepsId) => Promise<AiSteps | undefined>;
  /** 残した場所の ID を返す。 */
  readonly save: (steps: AiSteps) => Promise<StepsId>;
}

/** 作業を頼まれた会話の場所。 */
export interface WorkPlace {
  readonly file: SyncedFileName;
  readonly thread: CommentId;
}

/** AI が引き受けて、まだ終えていない作業。 */
export interface AiWork extends WorkPlace {
  /** AI に渡した、最後の発言。 */
  readonly given: CommentId;
  readonly kind: AiKind;
  /** 会話の最後の発言。これより後に何か書かれたら、画面で再開を勧めない。 */
  readonly last: CommentId;
  readonly name: AiName;
  readonly session?: AiSession | undefined;
  readonly settings: AiSettings;
  readonly state: "running" | "stopped";
}

/** AI が終えていない作業。急に終わっても残るように、ファイルに置く。 */
export interface WorkStore {
  /** 途中で止まり、もう動いていないもの。 */
  readonly listInterrupted: () => Promise<readonly AiWork[]>;
  readonly remove: (place: WorkPlace) => Promise<void>;
  readonly save: (work: AiWork) => Promise<void>;
}
