import { t } from "../../../shared/lib/i18n";
import { decodeMermaidText } from "../../../shared/lib/mermaid";
import { toSequenceItems, type SequenceDbEntry } from "./sequence-import-items";
import { toSequenceTextId } from "./sequence-mermaid-text";
import { isSequenceParticipantKind } from "./sequence-participant-kinds";
import type { SequenceDiagram, SequenceParticipant } from "./sequence-diagram-types";

/** タイトルのない Mermaid を読み込んだときに付ける名前。 */
export const untitledSequenceDiagramTitle = t("インポートしたシーケンス図");

type SequenceActor = {
  readonly description: string;
  readonly name: string;
  readonly type: string;
};

type SequenceDb = {
  readonly getActors: () => ReadonlyMap<string, SequenceActor>;
  readonly getBoxes: () => readonly unknown[];
  readonly getCreatedActors: () => ReadonlyMap<string, number>;
  readonly getDestroyedActors: () => ReadonlyMap<string, number>;
  readonly getDiagramTitle: () => string;
  readonly getMessages: () => readonly SequenceDbEntry[];
};

const autonumber = 26;

/**
 * Mermaid の sequenceDiagram を、キャンバスで編集できるシーケンス図にする。
 * sagyoba のモデルにないもの（box、rect、create / destroy など）は、黙って捨てずにエラーにする。
 */
export function importSequenceDatabase(db: object): SequenceDiagram {
  if (!isSequenceDb(db)) throw new Error(t("シーケンス図のデータを読み取れませんでした。"));
  const actors = [...db.getActors().values()];
  if (actors.length === 0) throw new Error(t("参加者がいる sequenceDiagram を入力してください。"));
  if (db.getBoxes().length > 0)
    throw new Error(t("参加者をまとめる box には、まだ対応していません。"));
  if (db.getCreatedActors().size + db.getDestroyedActors().size > 0)
    throw new Error(
      t("途中で参加者を作る・消す書き方（create / destroy）には、まだ対応していません。"),
    );
  const entries = db.getMessages();
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    title: decodeMermaidText(db.getDiagramTitle()) || untitledSequenceDiagramTitle,
    type: "sequence",
    showSequenceNumbers: hasSequenceNumbers(entries),
    participants: actors.map((actor, index) => toParticipant(actor, index)),
    ...toSequenceItems(
      entries.filter((entry) => entry.type !== autonumber),
      toSequenceTextId(actors[0].name),
    ),
    createdAt: now,
    updatedAt: now,
  };
}

function toParticipant(
  { description, name, type }: SequenceActor,
  index: number,
): SequenceParticipant {
  if (!isSequenceParticipantKind(type)) throw new Error(t("未対応の参加者の種類です: {0}", type));
  return {
    id: toSequenceTextId(name),
    ...(type === "participant" ? {} : { kind: type }),
    label: decodeMermaidText(description).replaceAll(/<br\s*\/?\s*>/giu, "\n"),
    order: index + 1,
  };
}

function hasSequenceNumbers(entries: readonly SequenceDbEntry[]): boolean {
  const index = entries.findIndex((entry) => entry.type === autonumber);
  if (index === -1) return false;
  if (index > 0) throw new Error(t("図の途中で番号を付け始める書き方には、まだ対応していません。"));
  if (entries.slice(1).some((entry) => entry.type === autonumber))
    throw new Error(t("図の途中で番号の付け方を変える書き方には、まだ対応していません。"));
  const { message } = entries[0];
  return typeof message === "object" && message.visible === true;
}

function isSequenceDb(db: object): db is SequenceDb {
  return "getActors" in db && "getMessages" in db && "getBoxes" in db;
}
