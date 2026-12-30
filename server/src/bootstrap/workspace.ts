import path from "node:path";
import { internalFolder } from "#shared/sync-protocol.ts";
import { FolderPathSchema } from "#shared/values.ts";
import type { FileText, SyncedFileName } from "#shared/values.ts";
import { systemClock } from "../adapters/system-clock.ts";
import { systemLanguage } from "../adapters/system-language.ts";
import { createAiFolders } from "../modules/ai-calls/infrastructure/ai-folders.ts";
import { createInstructionsStore } from "../modules/ai-calls/infrastructure/ai-instructions.ts";
import { createAiRunner } from "../modules/ai-calls/infrastructure/ai-runner.ts";
import { createCallLimitStore } from "../modules/ai-calls/infrastructure/call-limit-store.ts";
import { createStepsStore } from "../modules/ai-calls/infrastructure/steps-store.ts";
import { createWorkStore } from "../modules/ai-calls/infrastructure/work-store.ts";
import { createAiCalls, createResumption } from "../modules/ai-calls/public.ts";
import type {
  AiCalls,
  InstructionsStore,
  Resumption,
  StepsStore,
} from "../modules/ai-calls/public.ts";
import { createAnswerRepository } from "../modules/answers/infrastructure/answer-repository.ts";
import { createAnswers } from "../modules/answers/public.ts";
import type { SavedAnswers } from "../modules/answers/public.ts";
import { createCommentRepository } from "../modules/comments/infrastructure/comment-repository.ts";
import { createConfirmedMessages } from "../modules/comments/infrastructure/confirmed-messages.ts";
import { createPresenceRepository } from "../modules/comments/infrastructure/presence-repository.ts";
import { createComments } from "../modules/comments/public.ts";
import type { Comments } from "../modules/comments/public.ts";
import { createDelayedCommentRepository } from "../modules/delayed-comments/infrastructure/delayed-comment-repository.ts";
import { createDelayedComments } from "../modules/delayed-comments/public.ts";
import type { DelayedComments } from "../modules/delayed-comments/public.ts";
import { createFileRepository } from "../modules/files/infrastructure/file-repository.ts";
import { createFiles } from "../modules/files/public.ts";
import type { FileRepository, Files } from "../modules/files/public.ts";
import { createImageRepository } from "../modules/images/infrastructure/image-repository.ts";
import { createImages } from "../modules/images/public.ts";
import type { SavedImages } from "../modules/images/public.ts";
import { createReviewDraftRepository } from "../modules/review-drafts/infrastructure/review-draft-repository.ts";
import { createReviewDrafts } from "../modules/review-drafts/public.ts";
import type { ReviewDrafts } from "../modules/review-drafts/public.ts";
import { createScheduleRepository } from "../modules/schedules/infrastructure/schedule-repository.ts";
import { createSchedules } from "../modules/schedules/public.ts";
import type { Schedules } from "../modules/schedules/public.ts";
import { createTrashKeepStore } from "../modules/trash/infrastructure/trash-keep-store.ts";
import { createTrashRepository } from "../modules/trash/infrastructure/trash-repository.ts";
import { createTrash } from "../modules/trash/public.ts";
import type { Trash } from "../modules/trash/public.ts";
import { createRunInOrder } from "../shared/run-in-order.ts";
import { FilePathSchema } from "../shared/values.ts";
import type { DocumentText, FilePath } from "../shared/values.ts";

interface Workspace {
  readonly answers: SavedAnswers;
  readonly calls: AiCalls;
  readonly comments: Comments;
  readonly delayedComments: DelayedComments;
  readonly files: Files;
  readonly images: SavedImages;
  readonly instructions: InstructionsStore;
  /** 内部のフォルダと、AI が読む説明を用意する。 */
  readonly prepare: (aiGuide: DocumentText) => Promise<void>;
  readonly resumption: Resumption;
  readonly reviewDrafts: ReviewDrafts;
  readonly schedules: Schedules;
  readonly steps: StepsStore;
  readonly trash: Trash;
}

/** 図のフォルダの、AI が読む説明の場所。 */
export const toGuidePath = (directory: string): FilePath =>
  FilePathSchema.parse(path.join(directory, internalFolder, "README.md"));

/** コメントの付いたファイルの中身を読む。 */
const toReadFile =
  (repository: Pick<FileRepository, "read">) =>
  async (name: SyncedFileName): Promise<FileText | undefined> => {
    const file = await repository.read(name);
    return file?.text;
  };

/** 図のフォルダのコメント。コメントを待つコマンドは、これだけを使う。 */
export const createFolderComments = (directory: string): Comments =>
  createComments({
    clock: systemClock,
    confirmed: createConfirmedMessages(directory),
    presence: createPresenceRepository(directory),
    readFile: toReadFile(createFileRepository(directory)),
    repository: createCommentRepository(directory),
    runInOrder: createRunInOrder(),
  });

/** AI を動かすもの。画面から呼ぶときも、予定で動かすときも、同じ許可で動かす。 */
const createAiParts = (directory: string, onError: (error: unknown) => void) => ({
  clock: systemClock,
  directory: FolderPathSchema.parse(directory),
  folders: createAiFolders(directory),
  guide: toGuidePath(directory),
  language: systemLanguage,
  onError,
  runner: createAiRunner(),
});

/** まだ AI に渡していない、後で送るコメントと、レビューの下書き。 */
const createUnsentParts = (
  directory: string,
  shared: Pick<Workspace, "comments" | "files"> & { readonly onError: (error: unknown) => void },
) => {
  const delayed = createDelayedCommentRepository(directory);
  const drafts = createReviewDraftRepository(directory);
  return {
    delayedComments: createDelayedComments({
      ...shared,
      clock: systemClock,
      repository: delayed,
      // コメントを書く順番の列とは分ける。同じ列だと、中で書くのを待ち続ける。
      runInOrder: createRunInOrder(),
    }),
    readUnsentTexts: async () => {
      const unsent = await Promise.all([delayed.list(), drafts.list()]);
      return unsent.flat().map(({ text }) => text);
    },
    reviewDrafts: createReviewDrafts({ ...shared, clock: systemClock, repository: drafts }),
  };
};

/** 図のフォルダを読み書きする処理を組み立てる。 */
export const createWorkspace = (
  directory: string,
  onError: (error: unknown) => void,
): Workspace => {
  const runInOrder = createRunInOrder();
  const fileRepository = createFileRepository(directory);
  const answerRepository = createAnswerRepository(directory);
  const commentRepository = createCommentRepository(directory);
  const instructions = createInstructionsStore(directory);
  const steps = createStepsStore(directory);
  const comments = createComments({
    clock: systemClock,
    confirmed: createConfirmedMessages(directory),
    presence: createPresenceRepository(directory),
    readFile: toReadFile(fileRepository),
    repository: commentRepository,
    runInOrder,
  });
  const files = createFiles({
    moveAnswers: answerRepository.move,
    moveComments: commentRepository.move,
    repository: fileRepository,
    runInOrder,
  });
  const ai = createAiParts(directory, onError);
  const { delayedComments, readUnsentTexts, reviewDrafts } = createUnsentParts(directory, {
    comments,
    files,
    onError,
  });
  const works = createWorkStore(directory);
  const calls = createAiCalls({
    ...ai,
    comments,
    instructions,
    limits: createCallLimitStore(),
    steps,
    works,
  });
  return {
    answers: createAnswers({ repository: answerRepository, runInOrder }),
    calls,
    comments,
    delayedComments,
    files,
    images: createImages({ onError, repository: createImageRepository(directory) }),
    instructions,
    prepare: async (aiGuide) => {
      await fileRepository.prepare(aiGuide);
      await commentRepository.prepare();
      await answerRepository.prepare();
    },
    resumption: createResumption({ calls, clock: systemClock, comments, onError, works }),
    reviewDrafts,
    schedules: createSchedules({
      ...ai,
      files,
      repository: createScheduleRepository(directory),
    }),
    steps,
    trash: createTrash({
      clock: systemClock,
      keep: createTrashKeepStore(),
      onError,
      repository: createTrashRepository({
        directory,
        onError,
        readLayout: fileRepository.readLayout,
        readUnsentTexts,
      }),
      runInOrder,
    }),
  };
};
