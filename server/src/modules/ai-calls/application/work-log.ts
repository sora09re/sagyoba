import type { CommentId } from "#shared/values.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import type { WaitingThread } from "../../comments/public.ts";
import type { AiSession } from "../domain/ai-run.ts";
import type { Conversation } from "./conversations.ts";
import type { AiWork, WorkStore } from "./ports.ts";

type WorkLogOptions = Pick<AiWork, "kind" | "name" | "settings"> & { readonly works: WorkStore };

const toLastId = ({ messages, thread }: WaitingThread): CommentId => messages.at(-1)?.id ?? thread;

/** 前に途中で止まった作業。 */
export interface StoppedWork {
  /** 続きを開けるときだけある。 */
  readonly conversation: Conversation | undefined;
}

/** この会話で、前に途中で止まった作業があれば返す。ほかの種類の AI の会話は、続けられない。 */
export const findStoppedWork = async (
  { kind, works }: Pick<WorkLogOptions, "kind" | "works">,
  { file, thread }: WaitingThread,
): Promise<StoppedWork | undefined> => {
  const all = await works.listInterrupted();
  const found = all.find((work) => work.file === file && work.thread === thread);
  if (found === undefined) {
    return undefined;
  }
  const { given, session } = found;
  return {
    conversation:
      found.kind === kind && session !== undefined ? { lastSent: given, session } : undefined,
  };
};

/** 終えていない作業を残す。急に止まっても、後で続きから再開できるようにする。 */
export const createWorkLog = (
  { kind, name, settings, works }: WorkLogOptions,
  waiting: WaitingThread,
) => {
  const { file, thread } = waiting;
  let given = toLastId(waiting);
  let session: AiSession | undefined;
  const save = async (state: AiWork["state"], last: CommentId) => {
    await works.save({ file, given, kind, last, name, session, settings, state, thread });
  };
  const saveInBackground = () => {
    runInBackground(
      async () => {
        await save("running", given);
      },
      () => {
        // 残せなくても、AI は動かし続ける。
      },
    );
  };
  return {
    finish: async () => {
      await works.remove({ file, thread });
    },
    /** 書き足されたことも渡した。 */
    give: (latest: WaitingThread): void => {
      if (latest.file === file && latest.thread === thread) {
        given = toLastId(latest);
        saveInBackground();
      }
    },
    /** AI との会話が始まったら、番号を残す。 */
    open: (opened: AiSession): void => {
      session = opened;
      saveInBackground();
    },
    start: saveInBackground,
    /** last は、止まったときの最後の発言。 */
    stop: async (last: CommentId | undefined) => {
      await save("stopped", last ?? given);
    },
  };
};

export type WorkLog = ReturnType<typeof createWorkLog>;
