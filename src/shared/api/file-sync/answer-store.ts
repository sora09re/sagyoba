import type { Answers, SyncedAnswers } from "#shared/sync-protocol.ts";
import type { SyncedFileName } from "#shared/values.ts";

const noAnswers: Answers = {};

type AnswerValue = boolean | string | readonly string[] | undefined;

export type AnswerStore = ReturnType<typeof createAnswerStore>;

/**
 * HTML ごとの、選んだものや書いたもの。描画には使わず、HTML を開いたときに読む。
 * send は、送れたかどうかを返す。つながっていないあいだに変えたところは、つながったら送る。
 */
export function createAnswerStore(send: (answers: SyncedAnswers) => boolean) {
  let saved: ReadonlyMap<SyncedFileName, Answers> = new Map();
  const unsent = new Map<SyncedFileName, Answers>();
  /** 送ったものが届き返すまでの、送る前の値。サーバーは少し待ってから知らせるので、後から届くことがある。 */
  const replaced = new Map<SyncedFileName, Map<string, readonly AnswerValue[]>>();
  const read = (name: SyncedFileName): Answers => ({
    ...(saved.get(name) ?? noAnswers),
    ...unsent.get(name),
  });
  const rememberReplaced = ({ answers, name }: SyncedAnswers) => {
    const current = saved.get(name) ?? noAnswers;
    const values = replaced.get(name) ?? new Map<string, readonly AnswerValue[]>();
    for (const [key, next] of Object.entries(answers)) {
      const before = toValue(current, key);
      if (isSame(before, next)) continue;
      const older = [...(values.get(key) ?? []), before];
      values.set(
        key,
        older.filter((value) => !isSame(value, next)),
      );
    }
    replaced.set(name, values);
  };
  /** 送る前の値が遅れて届いたところは、送った値のままにする。 */
  const withoutReplaced = ({ answers, name }: SyncedAnswers): Answers => {
    const values = replaced.get(name);
    if (values === undefined) return answers;
    const isLate = (key: string) =>
      values.get(key)?.some((value) => isSame(value, toValue(answers, key))) ?? false;
    const kept = Object.entries(saved.get(name) ?? noAnswers).filter(([key]) => isLate(key));
    for (const key of values.keys()) if (!isLate(key)) values.delete(key);
    return { ...answers, ...Object.fromEntries(kept) };
  };
  const sendChange = (change: SyncedAnswers): boolean => {
    if (!send(change)) return false;
    rememberReplaced(change);
    saved = new Map(saved).set(change.name, { ...saved.get(change.name), ...change.answers });
    return true;
  };

  return {
    read,
    /** サーバーから届いた。 */
    receive: (received: SyncedAnswers) => {
      saved = new Map(saved).set(received.name, withoutReplaced(received));
    },
    /** つながったときに、まだ送っていないところを送る。 */
    receiveAll: (all: readonly SyncedAnswers[]) => {
      replaced.clear();
      saved = new Map(all.map(({ answers, name }) => [name, answers]));
      for (const [name, answers] of unsent) if (sendChange({ answers, name })) unsent.delete(name);
    },
    /** 人が変えたところを残す。 */
    write: (change: SyncedAnswers) => {
      const { answers, name } = change;
      if (!sendChange(change)) unsent.set(name, { ...unsent.get(name), ...answers });
    },
    /** ファイルを消した。 */
    forget: (name: SyncedFileName) => {
      replaced.delete(name);
      saved = new Map(saved).set(name, noAnswers);
    },
  };
}

function toValue(answers: Answers, key: string): AnswerValue {
  return Object.entries(answers).find(([name]) => name === key)?.[1];
}

function isSame(left: AnswerValue, right: AnswerValue): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
