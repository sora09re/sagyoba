import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { accessSync, constants } from "node:fs";
import path from "node:path";
import type { Readable } from "node:stream";
import { text as readAll } from "node:stream/consumers";
import { z } from "zod";
import { aiKinds } from "#shared/ai-settings.ts";
import type { AiActivity } from "#shared/ai-activity.ts";
import type { AiKind, AiSettings } from "#shared/ai-settings.ts";
import { CommentTextSchema, orMissing, parseJson } from "#shared/values.ts";
import type { AiRunner, AiRunOptions } from "../application/ports.ts";
import { AiFailureSchema, AiSessionSchema } from "../domain/ai-run.ts";
import type { AiFailure, AiPrompt, AiRun, AiSession } from "../domain/ai-run.ts";
import { readClaudeActivity, readCodexActivity, readGeminiActivity } from "./ai-activity.ts";
import { readModels } from "./ai-models.ts";

interface AiTool {
  /** 起動するコマンド。 */
  readonly command: string;
  /** 出力の1行から、今していることを読む。関係のない行なら undefined。 */
  readonly readActivity: (event: unknown) => AiActivity | undefined;
  readonly readOutput: (output: string) => AiRun;
  /** 出力の1行から、会話の番号を読む。なければ undefined。 */
  readonly readSession: (event: unknown) => AiSession | undefined;
  readonly toArguments: (session: AiSession | undefined, settings: AiSettings) => readonly string[];
  /** 標準入力に渡す形にする。 */
  readonly toInput: (prompt: AiPrompt) => string;
}

/** Claude Code が1行に1つずつ出す出来事のうち、最後に出る結果。 */
const ClaudeResultSchema = z.object({
  is_error: z.unknown().optional(),
  result: orMissing(CommentTextSchema),
  session_id: orMissing(AiSessionSchema),
  type: z.literal("result"),
});

const readClaudeOutput = (output: string): AiRun => {
  const data = output
    .split("\n")
    .flatMap((line) => ClaudeResultSchema.safeParse(parseJson(line)).data ?? [])
    .at(-1);
  if (data?.is_error === true) {
    return { failure: AiFailureSchema.parse(data.result ?? "claude"), kind: "failed" };
  }
  return { kind: "finished", session: data?.session_id, text: data?.result };
};

/** Codex が1行に1つずつ出す出来事のうち、使うもの。 */
const CodexEventSchema = z.discriminatedUnion("type", [
  z.object({ thread_id: AiSessionSchema, type: z.literal("thread.started") }),
  z.object({
    error: orMissing(z.object({ message: AiFailureSchema })),
    type: z.literal("turn.failed"),
  }),
  z.object({
    item: z.object({ text: CommentTextSchema, type: z.literal("agent_message") }),
    type: z.literal("item.completed"),
  }),
]);

const readCodexOutput = (output: string): AiRun => {
  const events = output
    .split("\n")
    .flatMap((line) => CodexEventSchema.safeParse(parseJson(line)).data ?? []);
  const failed = events.findLast((event) => event.type === "turn.failed");
  if (failed !== undefined) {
    return { failure: failed.error?.message ?? AiFailureSchema.parse("codex"), kind: "failed" };
  }
  return {
    kind: "finished",
    session: events.findLast((event) => event.type === "thread.started")?.thread_id,
    text: events.findLast((event) => event.type === "item.completed")?.item.text,
  };
};

/** Antigravity CLI が1行に1つずつ出す出来事のうち、最後に出る結果。 */
const GeminiEventSchema = z.object({
  event: z.literal("result"),
  result: z.object({
    conversation_id: orMissing(AiSessionSchema),
    error: orMissing(AiFailureSchema),
    response: orMissing(CommentTextSchema),
    status: z.string(),
  }),
});

const readGeminiOutput = (output: string): AiRun => {
  const result = output
    .split("\n")
    .flatMap((line) => GeminiEventSchema.safeParse(parseJson(line)).data ?? [])
    .at(-1)?.result;
  if (result !== undefined && result.status !== "SUCCESS") {
    return { failure: result.error ?? AiFailureSchema.parse("agy"), kind: "failed" };
  }
  return { kind: "finished", session: result?.conversation_id, text: result?.response };
};

/** 会話の番号が入っている出来事。途中で止まっても続けられるよう、最後の結果を待たずに読む。 */
const ClaudeSessionSchema = z.object({ session_id: AiSessionSchema });

const CodexSessionSchema = z.object({ thread_id: AiSessionSchema });

const GeminiSessionSchema = z.object({ conversation_id: AiSessionSchema });

const asIs = (prompt: AiPrompt): string => prompt;

/** 動かし方。確認の画面を出せないので、どれも確認なしで動かす。使う人の許可は ai-folders.ts で確かめる。 */
const tools: Readonly<Record<AiKind, AiTool>> = {
  claude: {
    command: "claude",
    readActivity: readClaudeActivity,
    readOutput: readClaudeOutput,
    readSession: (event) => ClaudeSessionSchema.safeParse(event).data?.session_id,
    toArguments: (session, { effort, model }) => [
      "-p",
      "--dangerously-skip-permissions",
      "--output-format",
      "stream-json",
      // -p で stream-json を使うときは、付けないと起動しない。
      "--verbose",
      ...(model === undefined ? [] : ["--model", model]),
      ...(effort === undefined ? [] : ["--effort", effort]),
      ...(session === undefined ? [] : ["--resume", session]),
    ],
    toInput: asIs,
  },
  codex: {
    command: "codex",
    readActivity: readCodexActivity,
    readOutput: readCodexOutput,
    readSession: (event) => CodexSessionSchema.safeParse(event).data?.thread_id,
    toArguments: (session, { effort, model }) => [
      "exec",
      ...(session === undefined ? [] : ["resume"]),
      "--dangerously-bypass-approvals-and-sandbox",
      "--skip-git-repo-check",
      "--json",
      ...(model === undefined ? [] : ["--model", model]),
      ...(effort === undefined ? [] : ["--config", `model_reasoning_effort="${effort}"`]),
      ...(session === undefined ? [] : [session]),
      "-",
    ],
    toInput: asIs,
  },
  // Gemini は、Antigravity CLI（agy）で動かす。Gemini CLI は、個人のアカウントでは使えなくなった。
  gemini: {
    command: "agy",
    readActivity: readGeminiActivity,
    readOutput: readGeminiOutput,
    readSession: (event) => GeminiSessionSchema.safeParse(event).data?.conversation_id,
    toArguments: (session, { effort, model }) => [
      // 裏で動き続けるサーバーに任せず、「止める」で全部が止まるようにする。
      "--no-server",
      "--input-format",
      "stream-json",
      "--output-format",
      "stream-json",
      "--dangerously-skip-permissions",
      ...(model === undefined ? [] : ["--model", model]),
      ...(effort === undefined ? [] : ["--effort", effort]),
      ...(session === undefined ? [] : ["--conversation", session]),
    ],
    toInput: (prompt) => `${JSON.stringify({ event: "user", message: { content: prompt } })}\n`,
  },
};

const isExecutable = (file: string): boolean => {
  try {
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

const findAiKinds = (): readonly AiKind[] => {
  // Windows では、npm で入れた claude と codex（.cmd）を直に起動できず、止め方も違う。確かめるまでは呼べないようにする。
  if (process.platform === "win32") {
    return [];
  }
  const folders = (process.env.PATH ?? "").split(path.delimiter).filter((folder) => folder !== "");
  return aiKinds.filter((kind) =>
    folders.some((folder) => isExecutable(path.join(folder, tools[kind].command))),
  );
};

/**
 * AI の中からサーバーを起動していても、別の会話として動かす。
 * 開発サーバーが決めた NODE_ENV も渡さない。渡すと、AI が作るビルドに開発用の React が入る。
 */
const toEnvironment = (): NodeJS.ProcessEnv => {
  const {
    CLAUDE_CODE_ENTRYPOINT: _entrypoint,
    CLAUDECODE: _nested,
    NODE_ENV: _mode,
    ...environment
  } = process.env;
  return environment;
};

/** 終わるまで待つ。失敗したら、その理由を返す。 */
const waitForEnd = async (child: ChildProcess, kind: AiKind): Promise<AiFailure | undefined> => {
  try {
    await once(child, "close");
    return child.exitCode === 0
      ? undefined
      : AiFailureSchema.parse(`${kind} (${String(child.exitCode)})`);
  } catch (error) {
    return AiFailureSchema.parse(String(error));
  }
};

/** 最後まで読む。1行届くたびに onLine へ渡す。 */
const readLines = async (stream: Readable, onLine: (line: string) => void): Promise<string> => {
  stream.setEncoding("utf-8");
  const chunks: string[] = [];
  let rest = "";
  for await (const chunk of stream) {
    const piece = String(chunk);
    chunks.push(piece);
    const lines = `${rest}${piece}`.split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) {
      onLine(line);
    }
  }
  return chunks.join("");
};

const runAi = async (
  kind: AiKind,
  { folder, onActivity, onSession, prompt, session, settings, signal }: AiRunOptions,
): Promise<AiRun> => {
  const { command, readActivity, readOutput, readSession, toArguments, toInput } = tools[kind];
  const child = spawn(command, toArguments(session, settings), {
    cwd: folder,
    env: toEnvironment(),
    signal,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const kill = () => {
    child.kill();
  };
  // サーバーが先に終わっても、AI だけが動き続けないようにする。
  process.once("exit", kill);
  // 読む前に終わった AI に書くと失敗するが、理由は出力で分かる。
  child.stdin.on("error", () => {
    // 何もしない。
  });
  child.stdin.end(toInput(prompt));
  let opened: AiSession | undefined;
  const [output, errorOutput, failure] = await Promise.all([
    readLines(child.stdout, (line) => {
      const event = parseJson(line);
      const found = readSession(event);
      if (found !== undefined && found !== opened) {
        opened = found;
        onSession?.(found);
      }
      const activity = readActivity(event);
      if (activity !== undefined) {
        onActivity(activity);
      }
    }),
    readAll(child.stderr),
    waitForEnd(child, kind),
  ]);
  process.off("exit", kill);
  const run = readOutput(output);
  if (failure === undefined || run.kind === "failed") {
    return run;
  }
  return { failure: AiFailureSchema.safeParse(errorOutput).data ?? failure, kind: "failed" };
};

export const createAiRunner = (): AiRunner => ({ kinds: findAiKinds(), readModels, run: runAi });
