import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { parseCommentLog } from "#shared/comment-log.ts";
import {
  AiNameSchema,
  CommentIdSchema,
  CommentLinesSchema,
  FolderPathSchema,
  SyncedFileNameSchema,
  TypedFolderSchema,
} from "#shared/values.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";

/** はじめの頼みでは会話を始めたまま止まらず、続きを頼まれたら終える、にせの claude。 */
const fakeClaude = `#!/usr/bin/env node
const fs = require("node:fs");
const prompt = fs.readFileSync(0, "utf8");
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_RUNS, JSON.stringify({ args, prompt }) + "\\n");
if (args.includes("gone")) { console.error("No conversation found"); process.exit(1); }
if (prompt.includes("cut off")) console.log(JSON.stringify({ type: "result", result: "終わりました", session_id: "s-2" }));
else {
  console.log(JSON.stringify({ type: "system", subtype: "init", session_id: "s-1" }));
  setInterval(() => {}, 1000);
}
`;

const file = SyncedFileNameSchema.parse("a.mmd");

const thread = CommentIdSchema.parse("a");

const request = {
  name: file,
  text: CommentLinesSchema.parse('{"by":"user","reply":"a","id":"b","text":"続きから"}\n'),
  thread,
};

let root = "";

let workspace: ReturnType<typeof createWorkspace>;

let running: Promise<void> | undefined;

const eventually = async (check: () => Promise<void>) => {
  await vi.waitFor(check, { interval: 50, timeout: 8000 });
};

const readMessages = async () => {
  const { text } = await workspace.comments.read(file);
  return parseCommentLog(text).threads[0]?.messages ?? [];
};

const readRuns = async () => await readFile(path.join(root, "runs.jsonl"), "utf-8");

const expectFinished = async () => {
  await eventually(async () => {
    const messages = await readMessages();
    expect(messages.at(-1)).toMatchObject({ by: "ai", name: "Claude", text: "終わりました" });
    await expect(workspace.resumption.list()).resolves.toStrictEqual([]);
  });
};

/** AI に頼み、途中で帰す。 */
const stopInTheMiddle = async () => {
  running = workspace.calls.call({ kind: "claude", settings: {} });
  await workspace.comments.appendByPerson({
    name: file,
    text: CommentLinesSchema.parse('{"by":"user","id":"a","text":"長い仕事"}\n'),
  });
  const folder = path.join(root, "config/ai-works");
  await eventually(async () => {
    const [name = ""] = await readdir(folder);
    await expect(readFile(path.join(folder, name), "utf-8")).resolves.toContain("s-1");
  });
  await expect(workspace.resumption.list()).resolves.toStrictEqual([]);
  workspace.calls.dismiss(AiNameSchema.parse("Claude"));
  await running;
  const [name = ""] = await readdir(folder);
  return path.join(folder, name);
};

describe("resuming the work of AI", () => {
  beforeEach(async () => {
    root = await realpath(await mkdtemp(path.join(os.tmpdir(), "resume-ai-")));
    await mkdir(path.join(root, "diagrams/.sagyoba/comments"), { recursive: true });
    await mkdir(path.join(root, "bin"));
    await writeFile(path.join(root, "bin/claude"), fakeClaude, { mode: 0o755 });
    const folders = [path.join(root, "bin"), path.dirname(process.execPath)];
    vi.stubEnv("PATH", folders.join(path.delimiter));
    vi.stubEnv("SAGYOBA_CONFIG_DIR", path.join(root, "config"));
    vi.stubEnv("FAKE_RUNS", path.join(root, "runs.jsonl"));
    workspace = createWorkspace(path.join(root, "diagrams"), () => {});
    await workspace.calls.choose(TypedFolderSchema.parse(root));
    await workspace.calls.allow(FolderPathSchema.parse(root));
  });

  afterEach(async () => {
    workspace.calls.stop();
    await running;
    vi.unstubAllEnvs();
    await rm(root, { force: true, recursive: true });
  });

  it("calls the same AI again, and continues its conversation", async () => {
    await stopInTheMiddle();
    const messages = await readMessages();
    await expect(workspace.resumption.list()).resolves.toStrictEqual([
      { ai: "Claude", last: messages.at(-1)?.id, name: file, thread },
    ]);
    await workspace.resumption.resume(request);
    await expectFinished();
    const runs = await readRuns();
    const last = runs.trim().split("\n").at(-1);
    expect(last).toContain('"--resume","s-1"');
    expect(last).toContain("cut off before it was finished");
    expect(last).not.toContain("長い仕事");
  });

  it("starts over from the thread when Sagyoba died and the conversation is gone", async () => {
    const saved = await stopInTheMiddle();
    // 急に終わったときの形にする。AI の返事はなく、書いたプロセスはもういない。
    const { pid } = spawnSync(process.execPath, ["--version"]);
    const text = await readFile(saved, "utf-8");
    const died = text
      .replace(/"pid": \d+/u, `"pid": ${String(pid)}`)
      .replace('"stopped"', '"running"')
      .replace('"s-1"', '"gone"')
      .replace(/"last": "[^"]+"/u, '"last": "a"');
    await writeFile(saved, died);
    const log = path.join(root, "diagrams/.sagyoba/comments/a.mmd.jsonl");
    const lines = await readFile(log, "utf-8");
    await writeFile(log, `${lines.split("\n").slice(0, 2).join("\n")}\n`);
    await expect(workspace.resumption.list()).resolves.toMatchObject([{ last: "a" }]);
    await workspace.resumption.resume(request);
    await expectFinished();
    // まだ返事を待っている会話なので、言葉は足さない。
    await expect(readMessages()).resolves.toHaveLength(2);
    const runs = await readRuns();
    expect(runs.trim().split("\n")).toStrictEqual([
      expect.not.stringContaining("cut off"),
      expect.stringContaining('"--resume","gone"'),
      // 会話を読み直して始めるので、はじめの頼みから渡す。
      expect.stringMatching(/^(?!.*--resume).*長い仕事.*cut off/u),
    ]);
  });
});
