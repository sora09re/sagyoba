import type { InterruptedThread, ResumeRequest } from "#shared/ai-connections.ts";
import { loopInOrder } from "#shared/in-order.ts";
import type { Clock } from "../../../shared/clock.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import { MillisecondsSchema } from "../../../shared/values.ts";
import type { Comments } from "../../comments/public.ts";
import type { AiCalls } from "./ai-calls.ts";
import type { AiWork, WorkStore } from "./ports.ts";

const checkInterval = MillisecondsSchema.parse(50);

/** 呼んだ AI が待ち始めるまで、確かめる回数。上限に達していて呼べなければ、ほかの AI に任せる。 */
const maxChecks = 40;

interface ResumptionOptions {
  readonly calls: Pick<AiCalls, "call" | "read">;
  readonly clock: Clock;
  readonly comments: Pick<Comments, "appendByPerson" | "readPresence">;
  readonly onError: (error: unknown) => void;
  readonly works: Pick<WorkStore, "listInterrupted">;
}

/** 途中で止まった AI の作業を、人が押したら再開する。 */
export const createResumption = ({ calls, clock, comments, onError, works }: ResumptionOptions) => {
  let isResuming = false;

  /** 止まる前と同じ名前で呼ぶ。同じ名前なら、ほかの AI は引き受けずに任せる。 */
  const callAgain = async ({ kind, name, settings }: AiWork) => {
    const { names } = await calls.read();
    if (names.includes(name)) {
      return;
    }
    runInBackground(async () => {
      await calls.call({ kind, settings }, name);
    }, onError);
    let count = 0;
    await loopInOrder(async () => {
      if (count >= maxChecks) {
        return { done: true, value: undefined };
      }
      const ais = await comments.readPresence();
      if (ais.some((ai) => ai.name === name && ai.state === "waiting")) {
        return { done: true, value: undefined };
      }
      await clock.sleep(checkInterval);
      count += 1;
      return { done: false };
    });
  };

  return {
    /** 再開できる会話。AI を動かす許可がなければ、押しても動かないので出さない。 */
    list: async (): Promise<readonly InterruptedThread[]> => {
      const [{ allowedFolders, folder, kinds }, all] = await Promise.all([
        calls.read(),
        works.listInterrupted(),
      ]);
      return allowedFolders.includes(folder)
        ? all
            .filter(({ kind }) => kinds.includes(kind))
            .map(({ file, last, name, thread }) => ({ ai: name, last, name: file, thread }))
        : [];
    },
    /** AI を呼び直してから、要れば、再開を頼む言葉を会話に足す。 */
    resume: async ({ name, text, thread }: ResumeRequest): Promise<void> => {
      if (isResuming) {
        return;
      }
      isResuming = true;
      try {
        const all = await works.listInterrupted();
        const work = all.find((one) => one.file === name && one.thread === thread);
        if (work !== undefined) {
          await callAgain(work);
        }
        // 返事を残せずに止まったなら、会話はまだ返事を待っているので、呼ぶだけで再開する。
        if (work !== undefined && work.last !== work.given) {
          await comments.appendByPerson({ name, text });
        }
      } finally {
        isResuming = false;
      }
    },
  };
};

export type Resumption = ReturnType<typeof createResumption>;
