import { z } from "zod";
import { AiKindSchema, AiSettingsSchema } from "#shared/ai-settings.ts";
import {
  AiNameSchema,
  CommentIdSchema,
  orMissing,
  parseJson,
  SyncedFileNameSchema,
} from "#shared/values.ts";
import { toFolderConfigPath, writePrivateJson } from "../../../adapters/folder-config.ts";
import { isAlive } from "../../../adapters/is-alive.ts";
import { readText } from "../../../adapters/read-text.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";
import type { WorkPlace, WorkStore } from "../application/ports.ts";
import { AiSessionSchema } from "../domain/ai-run.ts";

const maxWorks = 200;

const WorkSchema = z
  .object({
    file: SyncedFileNameSchema,
    given: CommentIdSchema,
    kind: AiKindSchema,
    last: CommentIdSchema,
    name: AiNameSchema,
    session: AiSessionSchema.optional(),
    settings: AiSettingsSchema,
    state: z.enum(["running", "stopped"]),
    thread: CommentIdSchema,
  })
  .readonly();

/** 読めないものだけを捨て、ほかは残す。 */
const WorksFileSchema = z.array(
  orMissing(z.object({ pid: z.int().positive(), work: WorkSchema }).readonly()),
);

/**
 * AI が終えていない作業。
 * もらったフォルダに仕込まれた会話の番号で動かさないよう、図のフォルダではなく、使う人の設定のフォルダに置く。
 */
export const createWorkStore = (directory: string): WorkStore => {
  const runInOrder = createRunInOrder();
  const toFile = async () => await toFolderConfigPath(directory, "ai-works", ".json");
  const readAll = async () => {
    const { data = [] } = WorksFileSchema.safeParse(parseJson(await readText(await toFile())));
    return data.filter((line) => line !== undefined);
  };
  const readOthers = async ({ file, thread }: WorkPlace) => {
    const lines = await readAll();
    return lines.filter(({ work }) => work.file !== file || work.thread !== thread);
  };
  return {
    listInterrupted: async () => {
      const lines = await readAll();
      // 書いた Sagyoba がもういなければ、動いていた AI も一緒に止まっている。
      return lines
        .filter(({ pid, work }) => work.state === "stopped" || !isAlive(pid))
        .map(({ work }) => work);
    },
    remove: async (place) => {
      await runInOrder(async () => {
        await writePrivateJson(await toFile(), await readOthers(place));
      });
    },
    save: async (work) => {
      await runInOrder(async () => {
        const lines = [{ pid: process.pid, work }, ...(await readOthers(work))];
        await writePrivateJson(await toFile(), lines.slice(0, maxWorks));
      });
    },
  };
};
