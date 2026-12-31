import type { AiActivity } from "#shared/ai-activity.ts";
import { whileInOrder } from "#shared/in-order.ts";
import type { AiKind, AiSettings } from "#shared/ai-settings.ts";
import { StepCountSchema } from "#shared/values.ts";
import type { AiName, FolderPath } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import type { Language } from "../../../shared/language.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import { MillisecondsSchema, toWrittenAt } from "../../../shared/values.ts";
import type { FilePath } from "../../../shared/values.ts";
import { toThreadLine, toUnsent } from "../../comments/public.ts";
import type { Comments, PresenceMark, WaitingThread } from "../../comments/public.ts";
import { AiFailureSchema, toFallback } from "../domain/ai-run.ts";
import type { AiRun } from "../domain/ai-run.ts";
import { toAddedPrompt, toPrompt } from "../domain/prompts.ts";
import { createStepRecorder } from "../domain/step-recorder.ts";
import type { StepRecorder } from "../domain/step-recorder.ts";
import { createConversations } from "./conversations.ts";
import type { Conversation, Conversations } from "./conversations.ts";
import type { AiRunner, AiRunOptions, InstructionsStore, StepsStore, WorkStore } from "./ports.ts";
import { createWorkLog, findStoppedWork } from "./work-log.ts";
import type { WorkLog } from "./work-log.ts";

/** 担当と対応中の印が切れる前に、書き直す間隔。 */
const renewInterval = MillisecondsSchema.parse(4 * 60_000);

export interface CalledAiOptions {
  /** 動かす許可が今もあるかを確かめる。なければ、signal で止める。 */
  readonly checkAllowed: () => Promise<void>;
  readonly clock: Clock;
  readonly comments: Comments;
  /** 図のフォルダ。 */
  readonly directory: FolderPath;
  /** AI を動かすフォルダ。 */
  readonly folder: FolderPath;
  /** AI が読む説明の場所。 */
  readonly guide: FilePath;
  readonly instructions: Pick<InstructionsStore, "read">;
  readonly kind: AiKind;
  /** AI の代わりに書く返事の言語。 */
  readonly language: Language;
  readonly name: AiName;
  readonly runner: AiRunner;
  readonly settings: AiSettings;
  readonly signal: AbortSignal;
  readonly steps: Pick<StepsStore, "save">;
  readonly works: WorkStore;
}

/** 「読んだ」と書いて引き受ける。ほかの AI が先に引き受けていたら undefined。 */
const takeThread = async (
  { comments, name }: CalledAiOptions,
  waiting: WaitingThread,
): Promise<WaitingThread | undefined> => {
  await comments.writeAs(name, [waiting], ({ thread }) => ({ read: thread }));
  const [mine] = await comments.keepMine([waiting], name);
  return mine;
};

/** AI を動かした結果と、渡したところまでの会話。 */
interface Answered {
  readonly given: readonly WaitingThread[];
  readonly run: AiRun;
}

/** 応えるあいだに使う、知らせる先。 */
interface Reports {
  readonly presence: PresenceMark;
  readonly recorder: StepRecorder;
  readonly work: WorkLog;
}

/** 前の会話の、どこから続けるか。 */
interface Continued {
  readonly remembered: Conversation | undefined;
  readonly wasStopped: boolean;
}

/** AI がしたことを残し、返事から見返せるようにする。 */
const saveSteps = async (
  { comments, name, steps }: CalledAiOptions,
  waiting: WaitingThread,
  recorder: StepRecorder,
): Promise<void> => {
  const done = recorder.list();
  const answer = await comments.findAnswer(waiting, name);
  if (done.length === 0 || answer === undefined) {
    return;
  }
  const id = await steps.save(done);
  await comments.writeAs(name, [waiting], () => ({
    count: StepCountSchema.parse(done.length),
    of: answer,
    steps: id,
  }));
};

/** 動かす直前に許可を確かめ、取り消されていたら動かさない。 */
const runIfAllowed = async (
  { checkAllowed, kind, runner, signal }: CalledAiOptions,
  run: AiRunOptions,
): Promise<AiRun> => {
  await checkAllowed();
  return signal.aborted
    ? { failure: AiFailureSchema.parse("not allowed"), kind: "failed" }
    : await runner.run(kind, run);
};

/** AI を動かす。そのあいだに人が書き足していたら、それも渡して続ける。 */
const runUntilAnswered = async (
  options: CalledAiOptions,
  waiting: WaitingThread,
  { remembered, wasStopped }: Continued,
  { presence, recorder, work }: Reports,
): Promise<Answered> => {
  const { clock, comments, folder, instructions, name, settings, signal } = options;
  const onActivity = (activity: AiActivity) => {
    recorder.add(activity, toWrittenAt(clock.now()));
    runInBackground(
      async () => {
        await presence.showActivity(activity);
      },
      () => {
        // 途中経過を出せなくても、AI は動かし続ける。
      },
    );
  };
  const shared = { folder, onActivity, onSession: work.open, settings, signal };
  const prompt = toPrompt(
    { ...options, instructions: await instructions.read() },
    toThreadLine(toUnsent(waiting, remembered?.lastSent, name)),
    {
      hasReview: (waiting.review ?? []).length > 0,
      isContinued: remembered !== undefined,
      wasStopped,
    },
  );
  const { session } = remembered ?? {};
  let run = await runIfAllowed(options, { ...shared, prompt, session });
  // まとめて頼まれた会話にも、書き足されていることがある。
  let given = [waiting, ...(waiting.review ?? [])];
  let [added] = await comments.findAdded(given);
  await whileInOrder(
    () => added !== undefined && run.kind === "finished" && !signal.aborted,
    async () => {
      if (added === undefined || run.kind !== "finished") {
        return;
      }
      const { file, thread } = added;
      const known = given.find((one) => one.file === file && one.thread === thread);
      // 会話の続きなので、順に動かす。
      const current = { ...options, instructions: await instructions.read() };
      const unsent = toUnsent(added, known?.messages.at(-1)?.id, name);
      const next = toAddedPrompt(current, toThreadLine(unsent));
      run = await runIfAllowed(options, { ...shared, prompt: next, session: run.session });
      const latest = added;
      work.give(latest);
      given = given.map((one) => (one === known ? latest : one));
      [added] = await comments.findAdded(given);
    },
  );
  return { given, run };
};

/** 応えてもらう。止まる前の会話をもう開けなければ、会話を読み直して始める。 */
const runOrStartOver = async (
  options: CalledAiOptions,
  waiting: WaitingThread,
  conversations: Conversations,
  reports: Reports,
): Promise<Answered> => {
  const stopped = await findStoppedWork(options, waiting);
  reports.work.start();
  const wasStopped = stopped !== undefined;
  const remembered = conversations.recall(waiting) ?? stopped?.conversation;
  const answered = await runUntilAnswered(options, waiting, { remembered, wasStopped }, reports);
  const canStartOver =
    stopped?.conversation !== undefined &&
    answered.run.kind === "failed" &&
    !options.signal.aborted &&
    reports.recorder.list().length === 0;
  return canStartOver
    ? await runUntilAnswered(options, waiting, { remembered: undefined, wasStopped }, reports)
    : answered;
};

/** 終えたら忘れ、途中で止まったら、再開できるように残す。 */
const closeWork = async (
  { comments, name, signal }: CalledAiOptions,
  waiting: WaitingThread,
  run: AiRun,
  work: WorkLog,
): Promise<void> => {
  await (run.kind === "finished" && !signal.aborted
    ? work.finish()
    : work.stop(await comments.findAnswer(waiting, name)));
};

/** AI に応えてもらい、次に続けるための会話を覚える。 */
const answer = async (
  options: CalledAiOptions,
  waiting: WaitingThread,
  conversations: Conversations,
  presence: PresenceMark,
): Promise<void> => {
  const { clock, comments, kind, language, name, signal } = options;
  const renew = async () => {
    await presence.startWorking();
    const [mine] = await comments.keepMine([waiting], name);
    if (mine !== undefined) {
      await takeThread(options, mine);
    }
  };
  const stopRenewing = clock.repeat(renewInterval, () => {
    runInBackground(renew, () => {
      // 印を書けなくても、AI は動かし続ける。
    });
  });
  const recorder = createStepRecorder();
  const work = createWorkLog(options, waiting);
  try {
    const { given, run } = await runOrStartOver(options, waiting, conversations, {
      presence,
      recorder,
      work,
    });
    // AI が返事を書かずに終わったら、代わりに書く。返事のないままだと、同じコメントで動かし続けてしまう。
    const text = toFallback({ isStopped: signal.aborted, kind, language, run });
    await comments.writeAs(name, await comments.keepMine([waiting], name), ({ thread }) => ({
      reply: thread,
      text,
    }));
    await closeWork(options, waiting, run, work);
    // まとめて頼まれた会話の続きにも、同じ AI の会話で応える。何をどう直したかを覚えている。
    for (const known of given) {
      const session = run.kind === "finished" ? run.session : undefined;
      conversations.remember(known, session, known.messages.at(-1)?.id);
    }
    try {
      await saveSteps(options, waiting, recorder);
    } catch {
      // したことを残せなくても、返事は届いているので、次のコメントを待つ。
    }
  } finally {
    stopRenewing();
  }
};

/** 届いた会話を1つ引き受けて応える。届いた残りは引き受けないので、ほかの AI がいれば先に応えられる。 */
const answerNext = async (
  options: CalledAiOptions,
  conversations: Conversations,
  presence: PresenceMark,
): Promise<void> => {
  const { comments, name, signal } = options;
  const [waiting] = await comments.waitForThreads({ name, signal });
  if (waiting === undefined) {
    return;
  }
  await presence.startWorking();
  const mine = await takeThread(options, waiting);
  if (mine !== undefined) {
    await answer(options, mine, conversations, presence);
  }
};

/**
 * 画面から呼ばれた AI。止めるまで、コメントを待って応える。
 * 待つのはサーバーが行い、コメントが届いたときだけ AI を動かすので、待つあいだは AI の料金がかからない。
 */
export const runCalledAi = async (options: CalledAiOptions): Promise<void> => {
  const { clock, comments, name, signal } = options;
  const conversations = createConversations(clock);
  await whileInOrder(
    () => !signal.aborted,
    async () => {
      // 1つずつ順に応える。
      const presence = await comments.announce(name);
      try {
        await answerNext(options, conversations, presence);
      } finally {
        presence.leave();
      }
    },
  );
};
