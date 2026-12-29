import type { AiCallLimit, AiSettings } from "#shared/ai-settings.ts";
import type { AiCalls as AiCallsState, AiRequest } from "#shared/sync-protocol.ts";
import type { AiName, FolderPath, TypedFolder } from "#shared/values.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import { toFreeName } from "../domain/ai-name.ts";
import { runCalledAi } from "./called-ai.ts";
import type { CalledAiOptions } from "./called-ai.ts";
import { MillisecondsSchema } from "../../../shared/values.ts";
import type { AiFolders, CallLimitStore } from "./ports.ts";

/** 別の Sagyoba で許可が取り消されていないかを確かめる間隔。 */
const allowedInterval = MillisecondsSchema.parse(2000);

type AiCallsOptions = Omit<
  CalledAiOptions,
  "checkAllowed" | "folder" | "kind" | "name" | "settings" | "signal"
> & {
  readonly folders: AiFolders;
  readonly limits: CallLimitStore;
  readonly onError: (error: unknown) => void;
};

interface CalledAi {
  readonly abort: AbortController;
  readonly folder: FolderPath;
  readonly kind: AiRequest["kind"];
  readonly settings: AiSettings;
}

/**
 * 許可があるあいだだけ、AI を動かす。
 * 呼び始めてから取り消されることも、同じフォルダを使う別の Sagyoba で取り消されることもあるので、確かめ続ける。
 */
const runWhileAllowed = async (
  { folders, onError, ...options }: AiCallsOptions,
  { abort, ...ai }: CalledAi & Pick<CalledAiOptions, "kind" | "name">,
): Promise<void> => {
  const checkAllowed = async () => {
    const allowed = await folders.readAllowed();
    if (!allowed.includes(ai.folder)) {
      abort.abort();
    }
  };
  const stopChecking = options.clock.repeat(allowedInterval, () => {
    runInBackground(checkAllowed, onError);
  });
  try {
    await checkAllowed();
    await runCalledAi({ ...options, ...ai, checkAllowed, signal: abort.signal });
  } finally {
    stopChecking();
  }
};

/** 今いる AI を、もう一度呼ぶための頼み。 */
const toRequests = (called: Iterable<CalledAi>): readonly AiRequest[] =>
  Array.from(called, ({ kind, settings }) => ({ kind, settings }));

/** 画面から AI を呼び、帰す。動かすフォルダと、その許可も、画面から変える。 */
export const createAiCalls = (options: AiCallsOptions) => {
  const { comments, folders, limits, onError, runner } = options;
  const called = new Map<AiName, CalledAi>();
  let missingFolder: TypedFolder | undefined;

  return {
    allow: async (folder: FolderPath): Promise<void> => {
      // 画面で確かめたフォルダが、今も選ばれているときだけ許可する。
      if (folder === (await folders.readChosen())) {
        await folders.allow(folder);
      }
    },
    /** 呼んだ AI を帰すまで終わらない。 */
    call: async ({ kind, settings }: AiRequest): Promise<void> => {
      const [folder, allowed, limit, ais] = await Promise.all([
        folders.readChosen(),
        folders.readAllowed(),
        limits.read(),
        comments.readPresence(),
      ]);
      if (!allowed.includes(folder) || !runner.kinds.includes(kind) || called.size >= limit) {
        return;
      }
      const name = toFreeName(kind, [...called.keys(), ...ais.flatMap((ai) => ai.name ?? [])]);
      const abort = new AbortController();
      called.set(name, { abort, folder, kind, settings });
      try {
        await runWhileAllowed(options, { abort, folder, kind, name, settings });
      } catch (error) {
        onError(error);
      } finally {
        called.delete(name);
      }
    },
    /** 減らしても、もう動いている AI は止めない。 */
    changeLimit: async (limit: AiCallLimit): Promise<void> => {
      await limits.write(limit);
    },
    choose: async (input: TypedFolder): Promise<void> => {
      const folder = await folders.findFolder(input);
      missingFolder = folder === undefined ? input : undefined;
      if (folder !== undefined) {
        await folders.choose(folder);
      }
    },
    dismiss: (name: AiName): void => {
      called.get(name)?.abort.abort();
    },
    listRequests: () => toRequests(called.values()),
    read: async (): Promise<AiCallsState> => {
      const [folder, allowedFolders, limit, models] = await Promise.all([
        folders.readChosen(),
        folders.readAllowed(),
        limits.read(),
        runner.readModels(),
      ]);
      const names = [...called.keys()];
      const settings = [...called].map(([name, ai]) => ({ name, settings: ai.settings }));
      return {
        allowedFolders,
        folder,
        kinds: runner.kinds,
        limit,
        missingFolder,
        models,
        names,
        settings,
      };
    },
    /** 許可を取り消す。そのフォルダで動いている AI も止める。 */
    revoke: async (folder: FolderPath): Promise<void> => {
      await folders.revoke(folder);
      for (const ai of called.values()) {
        if (ai.folder === folder) {
          ai.abort.abort();
        }
      }
    },
    stop: (): void => {
      for (const { abort } of called.values()) {
        abort.abort();
      }
    },
  };
};

export type AiCalls = ReturnType<typeof createAiCalls>;
