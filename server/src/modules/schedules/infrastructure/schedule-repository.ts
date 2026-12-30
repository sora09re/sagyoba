import { mkdir, readdir, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { ScheduleRunSchema, ScheduleSchema } from "#shared/schedules.ts";
import type { ScheduleRun } from "#shared/schedules.ts";
import { FolderPathSchema, orMissing, parseJson } from "#shared/values.ts";
import {
  hasErrorCode,
  toFolderConfigPath,
  writePrivateJson,
} from "../../../adapters/folder-config.ts";
import { isAlive } from "../../../adapters/is-alive.ts";
import { readText } from "../../../adapters/read-text.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";
import type { ScheduleRepository } from "../application/ports.ts";

const maxRuns = 50;

/** 読めない行だけを捨て、ほかの予定は残す。 */
const SchedulesFileSchema = z.object({
  /** 人がファイルを見たときに、どのフォルダのものか分かるように書く。 */
  directory: FolderPathSchema,
  schedules: z.array(orMissing(ScheduleSchema)),
});

const RunsFileSchema = z.array(
  orMissing(z.object({ pid: z.int().positive(), run: ScheduleRunSchema }).readonly()),
);

const isDefined = <T>(value: T | undefined): value is T => value !== undefined;

/** 書いた Sagyoba がもういなければ、終わりが書かれることはない。 */
const toShownRun = ({ pid, run }: { readonly pid: number; readonly run: ScheduleRun }) =>
  run.outcome.kind === "running" && !isAlive(pid)
    ? { ...run, outcome: { kind: "interrupted" as const } }
    : run;

/** 引き受けた印を作る。もうあれば false。 */
const createMark = async (file: string): Promise<boolean> => {
  try {
    await writeFile(file, "", { flag: "wx", mode: 0o600 });
    return true;
  } catch (error) {
    if (hasErrorCode(error, "EEXIST")) {
      return false;
    }
    throw error;
  }
};

/**
 * 図のフォルダ（directory）の予定と、動かした記録。
 * 呼んだ AI は確認なしでコマンドを実行できるので、もらったフォルダに入っていた予定が勝手に動かないよう、
 * 図のフォルダではなく、使う人の設定のフォルダに置く。
 */
export const createScheduleRepository = (directory: string): ScheduleRepository => {
  const runInOrder = createRunInOrder();
  const toFile = async (suffix: string) => await toFolderConfigPath(directory, "schedules", suffix);
  const readSchedules = async () => {
    const data: unknown = parseJson(await readText(await toFile(".json")));
    return (SchedulesFileSchema.safeParse(data).data?.schedules ?? []).filter(isDefined);
  };
  const readStoredRuns = async () => {
    const data: unknown = parseJson(await readText(await toFile("-runs.json")));
    return (RunsFileSchema.safeParse(data).data ?? []).filter(isDefined);
  };
  return {
    claim: async (id, due) => {
      const folder = await toFile("-claims");
      await mkdir(folder, { mode: 0o700, recursive: true });
      const mark = `${id}.${String(due)}`;
      if (!(await createMark(path.join(folder, mark)))) {
        return false;
      }
      const names = await readdir(folder);
      const old = names.filter((name) => name.startsWith(`${id}.`) && name !== mark);
      await Promise.all(
        old.map(async (name) => {
          await rm(path.join(folder, name), { force: true });
        }),
      );
      return true;
    },
    readRuns: async () => {
      const stored = await readStoredRuns();
      return stored.map((line) => toShownRun(line));
    },
    readSchedules,
    saveRun: async (run) => {
      await runInOrder(async () => {
        const stored = await readStoredRuns();
        const others = stored.filter((line) => line.run.id !== run.id);
        const lines = [{ pid: process.pid, run }, ...others].slice(0, maxRuns);
        await writePrivateJson(await toFile("-runs.json"), lines);
      });
    },
    updateSchedules: async (update) => {
      await runInOrder(async () => {
        const schedules = update(await readSchedules());
        await writePrivateJson(await toFile(".json"), {
          directory: await realpath(directory),
          schedules,
        });
      });
    },
  };
};
