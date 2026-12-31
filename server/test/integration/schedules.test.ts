import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { forEachInOrder } from "#shared/in-order.ts";
import { maxSchedules, ScheduleDraftSchema } from "#shared/schedules.ts";
import type { ScheduleChange } from "#shared/schedules.ts";
import {
  CommentTextSchema,
  FileTextSchema,
  FolderPathSchema,
  SyncedFileNameSchema,
} from "#shared/values.ts";
import { AiFailureSchema } from "../../src/modules/ai-calls/domain/ai-run.ts";
import type { AiRunner } from "../../src/modules/ai-calls/public.ts";
import { createFileRepository } from "../../src/modules/files/infrastructure/file-repository.ts";
import { createScheduleRepository } from "../../src/modules/schedules/infrastructure/schedule-repository.ts";
import { createSchedules } from "../../src/modules/schedules/public.ts";
import { createFiles } from "../../src/modules/files/public.ts";
import type { Clock } from "../../src/shared/clock.ts";
import { createRunInOrder } from "../../src/shared/run-in-order.ts";
import { FilePathSchema, InstantSchema } from "../../src/shared/values.ts";

let directory = "";

let root = "";

/** 2026-12-22（火）の時刻。 */
const at = (hours: number, minutes = 0, day = 22) =>
  new Date(2026, 11, day, hours, minutes).getTime();

let now = at(8);

type Run = AiRunner["run"];

const finish: Run = async () =>
  await Promise.resolve({ kind: "finished", text: CommentTextSchema.parse("作りました") });

const stops: (() => void)[] = [];

/** 開いた Sagyoba 1つ。tick は、決まった間隔の確認を1回行う。 */
const open = (run: Run = finish, allowed = [directory]) => {
  const tasks = new Set<() => void>();
  const clock: Clock = {
    now: () => InstantSchema.parse(now),
    repeat: (_interval, task) => {
      tasks.add(task);
      return () => {
        tasks.delete(task);
      };
    },
    sleep: async () => {
      await Promise.resolve();
    },
  };
  const ran = vi.fn<Run>(run);
  const folder = FolderPathSchema.parse(directory);
  const files = createFiles({
    moveAnswers: async () => {
      await Promise.resolve();
    },
    moveComments: async () => {
      await Promise.resolve();
    },
    repository: createFileRepository(directory),
    runInOrder: createRunInOrder(),
  });
  const schedules = createSchedules({
    clock,
    directory: folder,
    files,
    folders: {
      readAllowed: async () =>
        await Promise.resolve(allowed.map((place) => FolderPathSchema.parse(place))),
      readChosen: async () => await Promise.resolve(folder),
    },
    guide: FilePathSchema.parse(path.join(directory, "README.md")),
    language: "ja",
    onError: (error) => {
      throw error;
    },
    repository: createScheduleRepository(directory),
    runner: { kinds: ["claude"], run: ran },
  });
  stops.push(schedules.start());
  const tick = () => {
    for (const task of tasks) {
      task();
    }
  };
  /** 人が画面で書く。 */
  const writeOnPage = async (fileName: string, text: string) => {
    const name = SyncedFileNameSchema.parse(fileName);
    const file = await files.read(name);
    const result = await files.write({
      baseRevision: file?.revision,
      name,
      text: FileTextSchema.parse(text),
    });
    expect(result.kind).toBe("written");
  };
  return { ran, schedules, tick, writeOnPage };
};

const toSave = (changes: object = {}): ScheduleChange => ({
  action: "save",
  schedule: ScheduleDraftSchema.parse({
    days: [0, 1, 2, 3, 4, 5, 6],
    id: "morning",
    kind: "claude",
    prompt: "カンバンを作って",
    settings: { model: "opus" },
    state: "on",
    time: "09:00",
    title: "朝のカンバン",
    ...changes,
  }),
});

const eventually = async (check: () => Promise<void> | void) => {
  await vi.waitFor(check, { interval: 20, timeout: 4000 });
};

/** 確認が終わるのを待っても、動かないことを確かめる。 */
const settle = async () => {
  await sleep(150);
};

const setUp = async () => {
  now = at(8);
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), "schedules-")));
  directory = path.join(root, "diagrams");
  await mkdir(directory);
  vi.stubEnv("SAGYOBA_CONFIG_DIR", path.join(root, "config"));
};

const tearDown = async () => {
  for (const stop of stops.splice(0)) {
    stop();
  }
  await settle();
  vi.unstubAllEnvs();
  await rm(root, { force: true, recursive: true });
};

const readSchedule = async ({ schedules }: ReturnType<typeof open>) => {
  const board = await schedules.read();
  const [schedule] = board.schedules;
  if (schedule === undefined) {
    throw new Error("予定がありません");
  }
  return schedule;
};

const readRuns = async ({ schedules }: ReturnType<typeof open>) => {
  const { runs } = await schedules.read();
  return runs;
};

/** AI などが、画面を通さずに書く。 */
const write = async (name: string, text: string) => {
  await writeFile(path.join(directory, name), text);
};

describe("changed files of a run", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("leaves out the files that only the person changed on the page", async () => {
    await write("mine.md", "1");
    await write("both.md", "1");
    const app = open(async (...args) => {
      await app.writeOnPage("mine.md", "2");
      await app.writeOnPage("mine.md", "3");
      await app.writeOnPage("my-new.md", "1");
      await write("both.md", "AI");
      await app.writeOnPage("both.md", "AI と人");
      await write("today.md", "AI");
      return await finish(...args);
    });
    await app.schedules.change(toSave());
    now = at(9);
    app.tick();
    await eventually(async () => {
      const [run] = await readRuns(app);
      expect(run?.outcome).toMatchObject({ files: ["both.md", "today.md"], kind: "finished" });
    });
    await app.writeOnPage("mine.md", "4");
    await write("later.md", "終わった後");
    const [run] = await readRuns(app);
    expect(run?.outcome).toMatchObject({ files: ["both.md", "today.md"] });
  });
});

describe("schedules at their time", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("runs once when the time comes, and records the result and the changed files", async () => {
    await writeFile(path.join(directory, "old.md"), "# 前からある\n");
    const app = open(async () => {
      await writeFile(path.join(directory, "today.md"), "# 今日\n");
      return { kind: "finished", text: CommentTextSchema.parse("作りました") };
    });
    await app.schedules.change(toSave());
    app.tick();
    await settle();
    expect(app.ran).not.toHaveBeenCalled();

    now = at(9);
    app.tick();
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([
        {
          outcome: { files: ["today.md"], kind: "finished", text: "作りました" },
          title: "朝のカンバン",
          trigger: "on-time",
        },
      ]);
    });
    now = at(10);
    app.tick();
    await settle();
    expect(app.ran).toHaveBeenCalledOnce();
  });

  it("gives AI the request, the settings, and the time", async () => {
    const app = open();
    await app.schedules.change(toSave());
    now = at(9);
    app.tick();
    await eventually(() => {
      expect(app.ran).toHaveBeenCalledOnce();
    });
    const [kind, given] = app.ran.mock.calls[0] ?? [];
    expect(kind).toBe("claude");
    expect(given).toMatchObject({ folder: directory, settings: { model: "opus" } });
    expect(given?.prompt).toContain("カンバンを作って");
    expect(given?.prompt).toContain("2026-12-22 (Tuesday) 09:00");
  });

  it("runs only once for the days it was closed", async () => {
    const before = open();
    await before.schedules.change(toSave());
    stops.pop()?.();
    now = at(9, 30, 25);
    const app = open();
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([
        { outcome: { kind: "finished" }, trigger: "late" },
      ]);
    });
    expect(app.ran).toHaveBeenCalledOnce();
    expect(app.ran.mock.calls[0]?.[1].prompt).toContain("it was due at 09:00");
  });

  it("runs once even when the folder is open twice", async () => {
    const [one, other] = [open(), open()];
    await one.schedules.change(toSave());
    now = at(9);
    one.tick();
    other.tick();
    await eventually(async () => {
      await expect(readRuns(one)).resolves.toMatchObject([{ outcome: { kind: "finished" } }]);
    });
    await settle();
    expect(one.ran.mock.calls.length + other.ran.mock.calls.length).toBe(1);
  });
});

/** 時刻を進めて確かめ、記録が count 件になるまで待つ。 */
const pass = async (app: ReturnType<typeof open>, time: number, count: unknown) => {
  now = time;
  app.tick();
  await eventually(async () => {
    const runs = await readRuns(app);
    expect(runs.filter(({ outcome }) => outcome.kind === "finished")).toHaveLength(Number(count));
  });
};

describe("schedules that repeat, or run only once", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("repeats until the end of the day, and puts missed times together", async () => {
    const app = open();
    await app.schedules.change(toSave({ interval: { minutes: 30, until: "18:00" } }));
    await pass(app, at(9), 1);
    await pass(app, at(9, 30), 2);
    await pass(app, at(12, 20), 3);
    app.tick();
    await settle();
    expect(app.ran).toHaveBeenCalledTimes(3);
    await expect(readRuns(app)).resolves.toMatchObject([
      { trigger: "on-time" },
      { trigger: "on-time" },
      { trigger: "on-time" },
    ]);
  });

  it("runs once on its date, also when it was closed for weeks", async () => {
    const before = open();
    await before.schedules.change(toSave({ date: "2026-12-24" }));
    now = at(9, 0, 23);
    before.tick();
    await settle();
    expect(before.ran).not.toHaveBeenCalled();
    stops.pop()?.();
    now = new Date(2027, 0, 20, 8).getTime();
    const app = open();
    await pass(app, now, 1);
    await pass(app, new Date(2027, 0, 21, 10).getTime(), 1);
    expect(app.ran).toHaveBeenCalledOnce();
    await expect(readRuns(app)).resolves.toMatchObject([{ trigger: "late" }]);
  });
});

describe("schedules that must wait", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("does not run for a time that had passed when it was made, or while it is off", async () => {
    now = at(10);
    const app = open();
    await app.schedules.change(toSave());
    app.tick();
    await app.schedules.change(toSave({ id: "off", state: "off", time: "11:00" }));
    now = at(12);
    app.tick();
    await settle();
    expect(app.ran).not.toHaveBeenCalled();
  });

  it("runs one after another, in the order of their times", async () => {
    const first = Promise.withResolvers<string>();
    const app = open(async (...given) => {
      await first.promise;
      return await finish(...given);
    });
    await app.schedules.change(toSave({ id: "evening", time: "18:00", title: "夕方" }));
    await app.schedules.change(toSave());
    now = at(20);
    app.tick();
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([
        { outcome: { kind: "running" }, title: "朝のカンバン" },
      ]);
    });
    expect(app.ran).toHaveBeenCalledOnce();
    first.resolve("進む");
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([
        { outcome: { kind: "finished" }, title: "夕方" },
        { outcome: { kind: "finished" }, title: "朝のカンバン" },
      ]);
    });
  });
});

const waitForStop: Run = async (_kind, { signal }) => {
  await once(signal, "abort");
  return { failure: AiFailureSchema.parse("止まりました"), kind: "failed" };
};

describe("schedules moved by the person", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("runs now, and can be stopped", async () => {
    const app = open(waitForStop);
    await app.schedules.change(toSave());
    const { id } = await readSchedule(app);
    const runs = [
      app.schedules.change({ action: "run", id }),
      app.schedules.change({ action: "run", id }),
    ];
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([
        { outcome: { kind: "running" }, trigger: "manual" },
      ]);
    });
    await app.schedules.change({ action: "stop", id });
    await Promise.all(runs);
    await expect(readRuns(app)).resolves.toMatchObject([{ outcome: { kind: "stopped" } }]);
    expect(app.ran).toHaveBeenCalledOnce();
  });

  it("stops when the permission of the folder is taken back", async () => {
    const app = open(waitForStop);
    await app.schedules.change(toSave());
    now = at(9);
    app.tick();
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([{ outcome: { kind: "running" } }]);
    });
    app.schedules.stopIn(FolderPathSchema.parse(directory));
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([{ outcome: { kind: "stopped" } }]);
    });
  });

  it("never runs AI in a folder that is not allowed, and says so", async () => {
    const app = open(finish, []);
    await app.schedules.change(toSave());
    now = at(9);
    app.tick();
    await eventually(async () => {
      await expect(readRuns(app)).resolves.toMatchObject([
        {
          outcome: {
            kind: "failed",
            reason: `このフォルダでは AI の実行が許可されていません: ${directory}`,
          },
        },
      ]);
    });
    expect(app.ran).not.toHaveBeenCalled();
  });

  it("adds no schedule past the limit, but still changes one", async () => {
    const app = open();
    await forEachInOrder(
      Array.from({ length: maxSchedules + 1 }, (_, index) => index),
      async (index) => {
        // 1件ずつ足す。
        await app.schedules.change(toSave({ id: `s-${index}` }));
      },
    );
    await app.schedules.change(toSave({ id: "s-0", title: "変えた名前" }));
    const { schedules } = await app.schedules.read();
    expect(schedules).toHaveLength(maxSchedules);
    expect(schedules[0]).toMatchObject({ id: "s-0", title: "変えた名前" });
  });

  it("does not run again when only the request changes, and forgets a deleted schedule", async () => {
    const app = open();
    await app.schedules.change(toSave());
    const before = await readSchedule(app);
    now = at(8, 30);
    await app.schedules.change(toSave({ prompt: "別の頼み" }));
    const after = await readSchedule(app);
    expect(after).toMatchObject({ prompt: "別の頼み", since: before.since });
    await app.schedules.change(toSave({ time: "08:15" }));
    app.tick();
    await settle();
    expect(app.ran).not.toHaveBeenCalled();
    await app.schedules.change({ action: "delete", id: after.id });
    await expect(app.schedules.read()).resolves.toStrictEqual({ runs: [], schedules: [] });
  });
});
