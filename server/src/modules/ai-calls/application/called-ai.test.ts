import { describe, expect, it } from "vite-plus/test";
import { AiActivitySchema } from "#shared/ai-activity.ts";
import type { AiSteps } from "#shared/ai-activity.ts";
import { parseCommentLog } from "#shared/comment-log.ts";
import {
  AiInstructionsSchema,
  AiNameSchema,
  CommentLinesSchema,
  FileTextSchema,
  CommentTextSchema,
  FolderPathSchema,
  StepsIdSchema,
  SyncedFileNameSchema,
} from "#shared/values.ts";
import type { SyncedFileName } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";
import { FilePathSchema, InstantSchema } from "../../../shared/values.ts";
import { createComments } from "../../comments/public.ts";
import { AiSessionSchema } from "../domain/ai-run.ts";
import { runCalledAi } from "./called-ai.ts";
import type { AiRunOptions } from "./ports.ts";

const question = '{"by":"user","id":"a","text":"直して"}\n';

const settled = async () => {
  await Promise.resolve();
};

/** 1つの会話だけがある、メモリの中のコメント。 */
const createWorld = () => {
  const log = { isBroken: false, text: question };
  const time = {
    now: Date.parse("2026-01-31T09:00:00Z"),
    /** 待っているあいだに起きること。 */
    onSleep: () => {
      // はじめは何も起きない。
    },
  };
  const saved: AiSteps[] = [];
  const timers = new Set<number>();
  const clock: Clock = {
    now: () => InstantSchema.parse(time.now),
    repeat: (milliseconds) => {
      timers.add(milliseconds);
      return () => {
        timers.delete(milliseconds);
      };
    },
    sleep: async () => {
      await Promise.resolve();
      time.onSleep();
    },
  };
  const read = async (name: SyncedFileName) => {
    if (log.isBroken) {
      throw new Error("読めません");
    }
    return await Promise.resolve({ name, text: CommentLinesSchema.parse(log.text) });
  };
  const comments = createComments({
    clock,
    confirmed: { add: settled, findMissing: async () => await Promise.resolve(new Set()) },
    presence: {
      announce: async () =>
        await Promise.resolve({
          leave: () => {
            // 印は確かめない。
          },
          showActivity: settled,
          startWorking: settled,
        }),
      read: async () => await Promise.resolve([]),
    },
    readFile: async () => await Promise.resolve(FileTextSchema.parse("")),
    repository: {
      append: async ({ text }) => {
        await settled();
        log.text += text;
      },
      list: async () => [await read(SyncedFileNameSchema.parse("a.mmd"))],
      move: settled,
      prepare: settled,
      read,
    },
    runInOrder: createRunInOrder(),
  });
  return { clock, comments, log, saved, time, timers };
};

const run = async (
  world: ReturnType<typeof createWorld>,
  work: (options: AiRunOptions) => void,
  abort: AbortController,
  checkAllowed: () => Promise<void> = settled,
) => {
  await runCalledAi({
    checkAllowed,
    clock: world.clock,
    comments: world.comments,
    directory: FolderPathSchema.parse("/diagrams"),
    folder: FolderPathSchema.parse("/project"),
    guide: FilePathSchema.parse("/diagrams/README.md"),
    instructions: { read: async () => await Promise.resolve(AiInstructionsSchema.parse("")) },
    kind: "codex",
    language: "ja",
    name: AiNameSchema.parse("Codex"),
    runner: {
      kinds: ["codex"],
      readModels: async () => await Promise.resolve({ claude: [], codex: [], gemini: [] }),
      run: async (_kind, options) => {
        work(options);
        return await Promise.resolve({
          kind: "finished",
          session: AiSessionSchema.parse("s-1"),
          text: CommentTextSchema.parse("終わりました"),
        });
      },
    },
    settings: {},
    signal: abort.signal,
    steps: {
      save: async (steps) => {
        world.saved.push(steps);
        return await Promise.resolve(StepsIdSchema.parse("s"));
      },
    },
    works: {
      listInterrupted: async () => await Promise.resolve([]),
      remove: settled,
      save: settled,
    },
  });
};

describe("called AI", () => {
  it("keeps its claim only while it is working, and speaks for AI that did not reply", async () => {
    const world = createWorld();
    const abort = new AbortController();
    const during: number[] = [];
    await run(
      world,
      () => {
        during.push(world.timers.size);
        abort.abort();
      },
      abort,
    );
    expect(during).toStrictEqual([1]);
    expect(world.timers.size).toBe(0);
    expect(world.log.text).toContain("途中で止められた");
  });

  it("does not run AI when the permission was taken away before it starts", async () => {
    const world = createWorld();
    const abort = new AbortController();
    const runs: AiRunOptions[] = [];
    const work = (options: AiRunOptions) => {
      runs.push(options);
    };
    await run(world, work, abort, async () => {
      await settled();
      abort.abort();
    });
    expect(runs).toStrictEqual([]);
    expect(world.log.text).toContain("途中で止められた");
  });

  it("stops renewing its claim when the comments cannot be read", async () => {
    const world = createWorld();
    const breakLog = () => {
      world.log.isBroken = true;
    };
    await expect(run(world, breakLog, new AbortController())).rejects.toThrow("読めません");
    expect(world.timers.size).toBe(0);
  });

  it.each([
    { minutes: 59, session: "s-1", texts: ["続き"] },
    { minutes: 60, session: undefined, texts: ["直して", "終わりました", "続き"] },
  ])("after $minutes minutes, continues with $session", async ({ minutes, session, texts }) => {
    const world = createWorld();
    const abort = new AbortController();
    const runs: AiRunOptions[] = [];
    const work = (options: AiRunOptions) => {
      runs.push(options);
      if (runs.length === 2) {
        abort.abort();
      }
    };
    // 1つ目に応えて待ち始めたら、時間を進めて書き足す。
    world.time.onSleep = () => {
      world.time.now += minutes * 60_000;
      world.log.text += '{"by":"user","id":"b","reply":"a","text":"続き"}\n';
    };
    await run(world, work, abort);
    expect(runs.map((options) => options.session)).toStrictEqual([undefined, session]);
    const line = runs[1]?.prompt.split("\n").find((text) => text.startsWith('{"file"')) ?? "";
    const given = [...line.matchAll(/"text":"(?<text>[^"]*)"/gu)].map(({ groups }) => groups?.text);
    expect(given).toStrictEqual(texts);
  });
});

describe("called AI with a review", () => {
  it("runs once for all the comments, and follows up in the same session", async () => {
    const world = createWorld();
    world.log.text = [
      '{"by":"user","id":"all","review":["one","two"],"text":"まとめて"}',
      '{"by":"user","id":"one","text":"1つ目"}',
      '{"by":"user","id":"two","text":"2つ目"}',
      "",
    ].join("\n");
    const abort = new AbortController();
    const runs: AiRunOptions[] = [];
    const work = (options: AiRunOptions) => {
      runs.push(options);
      if (runs.length === 1) {
        world.log.text += '{"by":"ai","name":"Codex","reply":"one","text":"直した"}\n';
        world.log.text += '{"by":"ai","name":"Codex","reply":"all","text":"2件中 1件"}\n';
        return;
      }
      abort.abort();
    };
    world.time.onSleep = () => {
      world.log.text += '{"by":"user","reply":"two","text":"こっちは？"}\n';
    };
    await run(world, work, abort);
    expect(runs).toHaveLength(2);
    expect(runs[0]?.prompt).toMatch(/1つ目.*2つ目[^]*Comments sent together/u);
    expect(runs[1]).toMatchObject({ session: "s-1" });
    expect(runs[1]?.prompt).toContain("こっちは？");
    expect(runs[1]?.prompt).not.toContain("1つ目");
  });

  it("hands over what the person adds to one of the comments meanwhile", async () => {
    const world = createWorld();
    world.log.text = [
      '{"by":"user","id":"all","review":["one"],"text":"まとめて"}',
      '{"by":"user","id":"one","text":"1つ目"}',
      "",
    ].join("\n");
    const abort = new AbortController();
    const runs: AiRunOptions[] = [];
    const work = (options: AiRunOptions) => {
      runs.push(options);
      if (runs.length === 1) {
        world.log.text += '{"by":"user","reply":"one","text":"やっぱり別の名前で"}\n';
        world.log.text += '{"by":"ai","name":"Codex","reply":"one","text":"直した"}\n';
        world.log.text += '{"by":"ai","name":"Codex","reply":"all","text":"1件中 1件"}\n';
        return;
      }
      world.log.text += '{"by":"ai","name":"Codex","reply":"one","text":"名前も変えた"}\n';
      abort.abort();
    };
    await run(world, work, abort);
    expect(runs).toHaveLength(2);
    expect(runs[1]?.prompt).toContain("やっぱり別の名前で");
  });
});

describe("the steps of called AI", () => {
  it("keeps what AI did, and links it to the answer", async () => {
    const world = createWorld();
    const abort = new AbortController();
    const activity = AiActivitySchema.parse({ action: "read", detail: "a.ts" });
    const work = ({ onActivity }: AiRunOptions) => {
      onActivity(activity);
      world.log.text += '{"by":"ai","name":"Codex","reply":"a","text":"直しました"}\n';
      world.time.onSleep = () => {
        abort.abort();
      };
    };
    await run(world, work, abort);
    expect(world.saved).toStrictEqual([[{ activity, at: "2026-01-31T09:00:00.000Z" }]]);
    const { threads, unreadableLines } = parseCommentLog(CommentLinesSchema.parse(world.log.text));
    expect(threads[0]?.messages.map(({ steps, text }) => ({ steps, text }))).toStrictEqual([
      { steps: undefined, text: "直して" },
      { steps: { count: 1, id: "s" }, text: "直しました" },
    ]);
    expect(unreadableLines).toStrictEqual([]);
  });
});
