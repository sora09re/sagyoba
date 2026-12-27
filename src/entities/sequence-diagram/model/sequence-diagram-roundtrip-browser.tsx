import {
  array as arrayOf,
  assert,
  asyncProperty,
  constantFrom,
  integer,
  oneof,
  record,
} from "fast-check";
import { expect, it } from "vite-plus/test";
import { addSequenceExtension } from "./sequence-diagram-extension";
import {
  addSequenceParticipant,
  removeSequenceMessage,
  renameSequenceParticipant,
} from "./sequence-diagram";
import { parseMermaidImport } from "../../../shared/lib/mermaid";
import { insertSequenceMessage } from "./sequence-message-insert";
import { generateSequenceMermaid } from "./sequence-mermaid";
import { sequenceDiagramTemplate } from "./sequence-template";
import type { SequenceDiagram } from "./sequence-diagram-types";
import { byOrder } from "../../../shared/lib/ordered-items";

/**
 * シーケンス図をキャンバスと同じ操作でランダムに編集したあと、Mermaid に書き出して
 * mermaid の読み込み（パーサー）で読み直すと、参加者・メッセージ・ノートが同じ順番と文字で戻ることを確かめる。
 */

const numRuns = Number(import.meta.env.VITE_PROPERTY_RUNS ?? 30);
const labels = [
  "リクエスト",
  "ログイン画面でメールアドレスとパスワードを入力して送信する",
  "Authorization ヘッダーの Bearer トークンを検証する",
  "200 OK",
] as const;

type Edit = (diagram: SequenceDiagram) => SequenceDiagram;

const editArbitrary = oneof(
  constantFrom<Edit>((diagram) => addSequenceParticipant(diagram)),
  constantFrom<Edit>((diagram) => addSequenceExtension(diagram, { kind: "note" })),
  record({
    before: integer({ max: 20, min: -1 }),
    from: integer({ max: 9, min: 0 }),
    label: constantFrom(...labels),
    to: integer({ max: 9, min: 0 }),
  }).map((input): Edit => (diagram) => {
    const participants = diagram.participants.toSorted(byOrder);
    const items = [...diagram.messages, ...(diagram.extensions ?? [])];

    return insertSequenceMessage(diagram, {
      beforeItemId: items[input.before]?.id,
      fromParticipantId: participants[input.from % participants.length]?.id ?? "",
      label: input.label,
      toParticipantId: participants[input.to % participants.length]?.id ?? "",
    });
  }),
  record({ index: integer({ max: 9, min: 0 }), label: constantFrom(...labels) }).map(
    (input): Edit =>
      (diagram) => {
        const participant = diagram.participants[input.index % diagram.participants.length];

        return participant === undefined
          ? diagram
          : renameSequenceParticipant(diagram, {
              label: input.label,
              participantId: participant.id,
            });
      },
  ),
  integer({ max: 9, min: 0 }).map((index): Edit => (diagram) => {
    const message = diagram.messages[index % Math.max(1, diagram.messages.length)];

    return message === undefined
      ? diagram
      : removeSequenceMessage(diagram, { messageId: message.id });
  }),
);

type ParsedSignal = {
  readonly from?: string;
  readonly message?: unknown;
  readonly to?: string;
};

type SequenceDb = {
  readonly getActors: () => ReadonlyMap<string, { readonly description: string }>;
  readonly getMessages: () => readonly ParsedSignal[];
};

async function parseSequence(code: string) {
  const { parsed } = await parseMermaidImport(code);
  const { db } = parsed;

  if (!isSequenceDb(db)) {
    throw new Error(`Mermaid did not read a sequence diagram:\n${code}`);
  }

  return {
    actors: [...db.getActors().values()].map((actor) => actor.description),
    signals: db
      .getMessages()
      .filter((signal) => signal.from !== undefined && typeof signal.message === "string")
      .map((signal) => [signal.from, signal.to, signal.message]),
  };
}

function isSequenceDb(db: object): db is SequenceDb {
  return "getActors" in db && "getMessages" in db;
}

/** 書き出したコードの行から、mermaid が読み取るはずの参加者・メッセージ・ノートを並べる。 */
function toExpected(diagram: SequenceDiagram) {
  const lines = generateSequenceMermaid(diagram).split("\n");

  return {
    actors: diagram.participants.toSorted(byOrder).map((participant) => participant.label),
    signals: lines.flatMap((line) => toExpectedSignal(line.trim())),
  };
}

const notePattern = /^Note (?:over|left of|right of) (\w+)(?:,(\w+))?: (.*)$/u;
const messagePattern = /^(\w+?)(?:<<)?-{1,2}(?:>>|>|x|\))(\w+): (.*)$/u;

function toExpectedSignal(line: string): readonly (readonly string[])[] {
  const note = notePattern.exec(line);

  if (note !== null) {
    const [, from = "", to = from, text = ""] = note;

    return [[from, to, text]];
  }

  const message = messagePattern.exec(line);

  return message === null ? [] : [message.slice(1, 4)];
}

it("reads back the same participants, messages and notes after random canvas edits", async () => {
  await assert(
    asyncProperty(arrayOf(editArbitrary, { maxLength: 12 }), async (edits) => {
      const diagram = edits.reduce((current, edit) => edit(current), sequenceDiagramTemplate);
      const code = generateSequenceMermaid(diagram);

      expect(await parseSequence(code)).toEqual(toExpected(diagram));
    }),
    { endOnFailure: true, numRuns },
  );
}, 300_000);

it("compares real messages and notes, not empty lists", async () => {
  const diagram = addSequenceExtension(sequenceDiagramTemplate, { kind: "note" });
  const parsed = await parseSequence(generateSequenceMermaid(diagram));

  expect(parsed).toEqual({
    actors: ["利用者", "システム"],
    signals: [
      ["participant_1", "participant_2", "リクエスト"],
      ["participant_2", "participant_1", "レスポンス"],
      ["participant_1", "participant_2", "補足"],
    ],
  });
  expect(toExpected(diagram)).toEqual(parsed);
});
