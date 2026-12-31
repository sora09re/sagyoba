import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { z } from "zod";
import { AiRequestSchema } from "#shared/ai-calls.ts";
import { loopInOrder } from "#shared/in-order.ts";
import { AppVersionSchema, SyncKeySchema } from "#shared/values.ts";
import { FilePathSchema } from "../shared/values.ts";

// 新しい版で起動し直す。最初に起動したプロセスが残り、新しい版を子として動かす。
// 最初のプロセスが終わると、ターミナルで Ctrl+C が効かなくなるため。

const handoffMark = "SAGYOBA_HANDOFF";

/** これより長く起動しなければ、前の版に戻す。 */
const startTimeout = 30_000;

/** 前のサーバーから引き継ぐもの。開いている画面がそのままつながり、呼んだ AI も戻る。 */
const HandoffSchema = z
  .object({
    calls: z.array(AiRequestSchema).readonly(),
    /** 起動できず、前の版に戻したときの、起動できなかった版。 */
    failed: AppVersionSchema.optional(),
    key: SyncKeySchema,
    port: z.int().min(1).max(65_535),
  })
  .readonly();
export type Handoff = z.infer<typeof HandoffSchema>;

const NextStartSchema = z
  .object({ cliPath: FilePathSchema, handoff: HandoffSchema, version: AppVersionSchema })
  .readonly();
export type NextStart = z.infer<typeof NextStartSchema>;

/** 子から親への知らせ。 */
const ChildMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }).readonly(),
  z.object({ next: NextStartSchema, type: z.literal("restart") }).readonly(),
]);
type ChildMessage = z.infer<typeof ChildMessageSchema>;

const isChild = process.env[handoffMark] !== undefined && process.send !== undefined;
// ここから呼ぶ AI などには渡さない。
Reflect.deleteProperty(process.env, handoffMark);

/** 更新で起動されたときだけ、前のサーバーから引き継ぐものを受け取る。 */
export const receiveHandoff = async (): Promise<Handoff | undefined> => {
  if (!isChild) {
    return undefined;
  }
  const received: readonly unknown[] = await once(process, "message");
  return HandoffSchema.parse(received[0]);
};

const tellParent = (message: ChildMessage): void => {
  if (isChild && process.connected) {
    process.send?.(message);
  }
};

export const tellReady = (): void => {
  tellParent({ type: "ready" });
};

/** 親がいなくなったら止まる。残ると、止め方が分からないサーバーになる。 */
export const onParentGone = (stop: () => void): void => {
  if (isChild) {
    process.once("disconnect", stop);
    // 待っているだけで、止まったサーバーのプロセスが残らないようにする。
    process.channel?.unref();
  }
};

interface ChildResult {
  readonly code: number;
  readonly isReady: boolean;
  readonly next: NextStart | undefined;
}

const runChild = async (child: ChildProcess, handoff: Handoff): Promise<ChildResult> => {
  let isReady = false;
  let next: NextStart | undefined;
  const timer = setTimeout(() => {
    child.kill("SIGKILL");
  }, startTimeout);
  child.on("message", (data) => {
    const { data: message } = ChildMessageSchema.safeParse(data);
    if (message?.type === "ready") {
      isReady = true;
      clearTimeout(timer);
    }
    if (message?.type === "restart") {
      ({ next } = message);
    }
  });
  child.send(handoff, () => {
    // 起動してすぐ終わると送れないが、下の exit で分かる。
  });
  await once(child, "exit");
  clearTimeout(timer);
  return { code: child.exitCode ?? 1, isReady, next };
};

/** 起動し直すプロセスの親になり、止まるまで待つ。終了コードを返す。 */
const supervise = async (
  first: NextStart,
  directory: string,
  ownCliPath: NextStart["cliPath"],
): Promise<number> => {
  const running: { child?: ChildProcess; isStopping: boolean } = { isStopping: false };
  const stop = (signal: NodeJS.Signals) => {
    running.isStopping = true;
    // 端末の Ctrl+C は、子にも直接届く。
    if (signal !== "SIGINT" || !process.stdin.isTTY) {
      running.child?.kill(signal);
    }
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  let working = ownCliPath;
  let start = first;
  return await loopInOrder(async () => {
    const child = spawn(
      process.execPath,
      [start.cliPath, directory, "--port", String(start.handoff.port), "--no-open"],
      {
        env: { ...process.env, [handoffMark]: "1" },
        stdio: ["inherit", "inherit", "inherit", "ipc"],
      },
    );
    running.child = child;
    // 前のものが終わってから、次を起動する。
    const result = await runChild(child, start.handoff);
    const canGoBack = !result.isReady && start.cliPath !== working;
    if (running.isStopping || (result.next === undefined && !canGoBack)) {
      return { done: true, value: result.code };
    }
    if (result.isReady) {
      working = start.cliPath;
    }
    start = result.next ?? {
      ...start,
      cliPath: working,
      handoff: { ...start.handoff, failed: start.version },
    };
    return { done: false };
  });
};

/** サーバーを止めた後に呼ぶ。更新で起動されたプロセスなら、親に頼んで終わる。 */
export const restartWith = async (
  next: NextStart,
  directory: string,
  ownCliPath: NextStart["cliPath"],
): Promise<void> => {
  if (isChild) {
    tellParent({ next, type: "restart" });
    return;
  }
  process.exitCode = await supervise(next, directory, ownCliPath);
};
