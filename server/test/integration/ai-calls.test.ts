import { mkdir, mkdtemp, realpath, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AiCallLimitSchema } from "#shared/ai-settings.ts";
import { forEachInOrder } from "#shared/in-order.ts";
import { parseCommentLog } from "#shared/comment-log.ts";
import {
  AiEffortSchema,
  AiInstructionsSchema,
  AiModelSchema,
  AiNameSchema,
  CommentLinesSchema,
  FolderPathSchema,
  SyncedFileNameSchema,
  TypedFolderSchema,
} from "#shared/values.ts";
import { readText } from "../../src/adapters/read-text.ts";
import { createFolderComments, createWorkspace } from "../../src/bootstrap/workspace.ts";

let root = "";

let directory = "";

let calls: ReturnType<typeof createWorkspace>["calls"];

let instructions: ReturnType<typeof createWorkspace>["instructions"];

let running: Promise<void> | undefined;

/** 受け取ったものを runs.jsonl に残し、頼まれた言葉で動きを変える、にせの claude。 */
const fakeClaude = `#!/usr/bin/env node
const fs = require("node:fs");
const prompt = fs.readFileSync(0, "utf8");
fs.appendFileSync(process.env.FAKE_RUNS, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), prompt }) + "\\n");
const thread = JSON.parse(prompt.split("\\n").find((line) => line.startsWith('{"file"')));
const text = thread.messages.findLast((message) => message.by === "user").text;
const reply = (text) => fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ by: "ai", name: "Claude", reply: thread.thread, text }) + "\\n");
if (text.includes("失敗")) { console.error("ログインしてください"); process.exit(1); }
if (text.includes("長い")) setInterval(() => {}, 1000);
else {
  if (text.includes("書いて")) reply("書きました");
  if (text.includes("途中")) {
    // 人が画面で書き足すのを待つ。
    while (!fs.readFileSync(process.env.FAKE_LOG, "utf8").includes("追記")) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    reply("はじめの返事");
  }
  if (text === "追記") reply("追記への返事");
  console.log(JSON.stringify({ type: "result", is_error: false, result: "最後の言葉", session_id: "s-1" }));
}
`;

const file = SyncedFileNameSchema.parse("a.mmd");

const choose = async (folder: string) => {
  await calls.choose(TypedFolderSchema.parse(folder));
};

const allow = async (folder: string) => {
  await calls.allow(FolderPathSchema.parse(folder));
};

const write = async (line: string) => {
  await createFolderComments(directory).appendByPerson({
    name: file,
    text: CommentLinesSchema.parse(`${line}\n`),
  });
};

const readThread = async (id: string) => {
  const { text } = await createFolderComments(directory).read(file);
  return parseCommentLog(text).threads.find((thread) => thread.id === id);
};

const readRuns = async () => {
  const runs = (await readText(path.join(root, "runs.jsonl"))) ?? "";
  return runs.trim().split("\n");
};

/** AI が動き始めたら、同じ会話に書き足す。 */
const addWhileWorking = async () => {
  await vi.waitFor(
    async () => {
      await expect(readRuns()).resolves.toStrictEqual([expect.stringContaining("途中")]);
    },
    { interval: 50, timeout: 8000 },
  );
  await write('{"by":"user","reply":"a","text":"追記"}');
};

const readAnswer = async (id: string) => {
  const thread = await readThread(id);
  const last = thread?.messages.at(-1);
  return last?.by === "ai" ? last.text : undefined;
};

const eventually = async (check: () => Promise<void>) => {
  await vi.waitFor(check, { interval: 50, timeout: 8000 });
};

const setUp = async () => {
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), "ai-calls-")));
  directory = path.join(root, "diagrams");
  await mkdir(path.join(directory, ".sagyoba/comments"), { recursive: true });
  await mkdir(path.join(root, "bin"));
  await writeFile(path.join(root, "bin/claude"), fakeClaude, { mode: 0o755 });
  vi.stubEnv("PATH", [path.join(root, "bin"), path.dirname(process.execPath)].join(path.delimiter));
  vi.stubEnv("SAGYOBA_CONFIG_DIR", path.join(root, "config"));
  vi.stubEnv("FAKE_RUNS", path.join(root, "runs.jsonl"));
  vi.stubEnv("FAKE_LOG", path.join(directory, ".sagyoba/comments/a.mmd.jsonl"));
  ({ calls, instructions } = createWorkspace(directory, () => {}));
  await choose(root);
};

const tearDown = async () => {
  calls.stop();
  await running;
  running = undefined;
  vi.unstubAllEnvs();
  await rm(root, { force: true, recursive: true });
};

describe("calling AI", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("does nothing until the person allows the chosen folder", async () => {
    await calls.call({ kind: "claude", settings: {} });
    await allow(directory);
    await expect(calls.read()).resolves.toMatchObject({
      allowedFolders: [],
      folder: root,
      names: [],
    });
    await allow(root);
    await expect(calls.read()).resolves.toMatchObject({ allowedFolders: [root] });
  });

  it("runs AI in the chosen folder, and asks for permission again after a change", async () => {
    await allow(root);
    await choose(path.join(root, "missing"));
    await expect(calls.read()).resolves.toMatchObject({
      folder: root,
      missingFolder: path.join(root, "missing"),
    });
    const other = path.join(root, "bin");
    await choose(other);
    await calls.call({ kind: "claude", settings: {} });
    await expect(calls.read()).resolves.toMatchObject({ names: [] });
    await allow(other);
    running = calls.call({ kind: "claude", settings: {} });
    await write('{"by":"user","id":"a","text":"書いて"}');
    await eventually(async () => {
      await expect(readAnswer("a")).resolves.toBe("書きました");
    });
    await expect(readRuns()).resolves.toStrictEqual([
      expect.stringContaining(`"cwd":${JSON.stringify(other)}`),
    ]);
    await calls.revoke(FolderPathSchema.parse(other));
    await running;
    await expect(calls.read()).resolves.toMatchObject({ allowedFolders: [root], names: [] });
  });

  it("stops AI when another Sagyoba takes the permission away", async () => {
    await allow(root);
    running = calls.call({ kind: "claude", settings: {} });
    await eventually(async () => {
      await expect(calls.read()).resolves.toMatchObject({ names: ["Claude"] });
    });
    const other = createWorkspace(directory, () => {});
    await other.calls.revoke(FolderPathSchema.parse(root));
    await running;
    await write('{"by":"user","id":"a","text":"書いて"}');
    await expect(calls.read()).resolves.toMatchObject({ names: [] });
    await expect(readText(path.join(root, "runs.jsonl"))).resolves.toBeUndefined();
  });
});

describe("calling AI, and the settings of the person", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("keeps the settings private", async () => {
    await allow(root);
    await instructions.write(AiInstructionsSchema.parse("ひみつ"));
    await forEachInOrder(["ai-instructions.jsonl", "ai-call-folders.txt"], async (saved) => {
      const { mode } = await stat(path.join(root, "config", saved));
      expect(mode % 0o1000).toBe(0o600);
    });
  });

  it("keeps one conversation for each thread, and speaks for AI that did not write a reply", async () => {
    await allow(root);
    running = calls.call({ kind: "claude", settings: {} });
    await write('{"by":"user","id":"a","text":"書いて"}');
    await eventually(async () => {
      await expect(readAnswer("a")).resolves.toBe("書きました");
    });
    await write('{"by":"user","id":"b","text":"これは？"}');
    await eventually(async () => {
      await expect(readAnswer("b")).resolves.toBe("最後の言葉");
    });
    const thread = await readThread("a");
    expect(thread?.messages).toHaveLength(2);
    const runs = await readRuns();
    expect(runs).toHaveLength(2);
    expect(runs.join("")).not.toContain("--resume");

    await write('{"by":"user","reply":"a","id":"a-2","text":"もう一度書いて"}');
    await eventually(async () => {
      await expect(readRuns()).resolves.toHaveLength(3);
    });
    const all = await readRuns();
    const continued = all.at(-1);
    expect(continued).toContain('"--resume","s-1"');
    // 前に渡した言葉と、自分の返事は、もう渡さない。
    expect(continued).toContain(String.raw`"messages\":[{\"id\":\"a-2\"`);
  });
});

describe("calling AI, when things change", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("also answers what the person adds while AI is working", async () => {
    await allow(root);
    running = calls.call({ kind: "claude", settings: {} });
    await write('{"by":"user","id":"a","text":"途中"}');
    await addWhileWorking();
    await eventually(async () => {
      await expect(readAnswer("a")).resolves.toBe("追記への返事");
    });
    calls.stop();
    await running;
    await expect(readRuns()).resolves.toHaveLength(2);
  });

  it("gives the current instructions of the person with every comment", async () => {
    await allow(root);
    await instructions.write(AiInstructionsSchema.parse("結論から書く\nyomiyasu を使う"));
    running = calls.call({ kind: "claude", settings: {} });
    await write('{"by":"user","id":"a","text":"途中"}');
    await addWhileWorking();
    await eventually(async () => {
      await expect(readAnswer("a")).resolves.toBe("追記への返事");
    });
    await instructions.write(AiInstructionsSchema.parse(""));
    await write('{"by":"user","id":"b","text":"書いて"}');
    await eventually(async () => {
      await expect(readAnswer("b")).resolves.toBe("書きました");
    });
    const given = String.raw`<instructions>\n結論から書く\nyomiyasu を使う\n</instructions>`;
    await expect(readRuns()).resolves.toStrictEqual([
      expect.stringContaining(given),
      expect.stringContaining(given),
      expect.not.stringContaining("<instructions>"),
    ]);
  });

  it("tells the person why AI could not answer, without running it again", async () => {
    await allow(root);
    running = calls.call({ kind: "claude", settings: {} });
    await write('{"by":"user","id":"a","text":"失敗"}');
    await eventually(async () => {
      await expect(readAnswer("a")).resolves.toContain("ログインしてください");
    });
    await write('{"by":"user","id":"b","text":"書いて"}');
    await eventually(async () => {
      await expect(readAnswer("b")).resolves.toBe("書きました");
    });
    await expect(readRuns()).resolves.toHaveLength(2);
  });

  it("stops AI in the middle of its work", async () => {
    await allow(root);
    running = calls.call({ kind: "claude", settings: {} });
    await write('{"by":"user","id":"a","text":"長い仕事"}');
    await eventually(async () => {
      await expect(readRuns()).resolves.toStrictEqual([expect.stringContaining("長い仕事")]);
    });
    await expect(readThread("a")).resolves.toMatchObject({ claim: { name: "Claude" } });
    calls.dismiss(AiNameSchema.parse("Claude"));
    await running;
    await expect(readAnswer("a")).resolves.toContain("途中で止められた");
    await expect(calls.read()).resolves.toMatchObject({ names: [] });
  });
});

describe("calling AI, up to the limit", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("calls up to four AI until the person chooses another number", async () => {
    await expect(calls.read()).resolves.toMatchObject({ limit: 4 });
    await calls.changeLimit(AiCallLimitSchema.parse(6));
    // 別のフォルダを開いた Sagyoba でも、同じ数になる。
    const other = createWorkspace(root, () => {});
    await expect(other.calls.read()).resolves.toMatchObject({ limit: 6 });
    await writeFile(path.join(root, "config/ai-call-limit.json"), '{"limit":100}');
    await expect(calls.read()).resolves.toMatchObject({ limit: 4 });
  });

  it("does not call more AI than the limit, and keeps the running ones when it is lowered", async () => {
    await allow(root);
    await calls.changeLimit(AiCallLimitSchema.parse(2));
    const first = [1, 2].map(async () => {
      await calls.call({ kind: "claude", settings: {} });
    });
    running = Promise.all(first).then(() => {});
    await eventually(async () => {
      const { names } = await calls.read();
      expect(names).toHaveLength(2);
    });
    // 上限に達していれば、待たずに終わる。
    await calls.call({ kind: "claude", settings: {} });
    await calls.changeLimit(AiCallLimitSchema.parse(1));
    await calls.call({ kind: "claude", settings: {} });
    const { names } = await calls.read();
    expect(names).toHaveLength(2);
  });
});

const readCodex = async () => {
  const { models } = await calls.read();
  return models.codex;
};

describe("calling AI, with a chosen model", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("runs each AI with the model and the effort chosen for it", async () => {
    await allow(root);
    const settings = { effort: AiEffortSchema.parse("high"), model: AiModelSchema.parse("opus") };
    running = calls.call({ kind: "claude", settings });
    await write('{"by":"user","id":"a","text":"途中"}');
    await addWhileWorking();
    await eventually(async () => {
      await expect(readAnswer("a")).resolves.toBe("追記への返事");
    });
    await expect(calls.read()).resolves.toMatchObject({ settings: [{ name: "Claude", settings }] });
    const given = '"--model","opus","--effort","high"';
    await expect(readRuns()).resolves.toStrictEqual([
      expect.stringContaining(given),
      expect.stringContaining(given),
    ]);
  });

  it("offers Claude by the short names and by the names of the current versions", async () => {
    const { models } = await calls.read();
    const names = models.claude.map(({ name }) => name);
    expect(names).toStrictEqual(expect.arrayContaining(["opus", "claude-opus-5-6"]));
    expect(names).toStrictEqual(expect.arrayContaining(["sonnet", "claude-sonnet-5-6"]));
  });

  it("offers the models that Codex lists first, then the other known ones, each with its own levels", async () => {
    vi.stubEnv("CODEX_HOME", root);
    const known = await readCodex();
    expect(known.find(({ name }) => name === "gpt-5.5")?.efforts).not.toContain("max");
    expect(known.find(({ name }) => name === "gpt-6.1-sol")?.efforts).toContain("ultra");
    const models = [
      {
        slug: "gpt-a",
        supported_reasoning_levels: [{ effort: "low" }, { effort: "--bad" }, { effort: "deep" }],
        visibility: "list",
      },
      { slug: "gpt-5.5", visibility: "list" },
      { slug: "gpt-hidden", visibility: "hide" },
      { slug: "--bad", visibility: "list" },
    ];
    await writeFile(path.join(root, "models_cache.json"), JSON.stringify({ models }));
    const listed = await readCodex();
    expect(listed.slice(0, 2)).toStrictEqual([
      { efforts: ["low", "deep"], name: "gpt-a" },
      { efforts: ["low", "medium", "high", "xhigh"], name: "gpt-5.5" },
    ]);
    expect(listed).toHaveLength(known.length + 1);
  });
});
