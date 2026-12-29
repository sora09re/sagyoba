import { t } from "../../../../shared/lib/i18n";
import { decodeMermaidText } from "../../../../shared/lib/diagram-core";
import { canHaveSequenceBranches } from "./sequence-fragment-kinds";
import { toSequenceTextId } from "./sequence-mermaid-text";
import type {
  SequenceActivation,
  SequenceArrowType,
  SequenceDiagram,
  SequenceExtension,
  SequenceFragment,
  SequenceFragmentBranch,
  SequenceFragmentKind,
  SequenceMessage,
  SequenceNote,
} from "../studio-file/types";

/** Mermaid が読み取った、メッセージ・ノート・枠の始まりと終わり。 */
export type SequenceDbEntry = {
  readonly centralConnection?: number;
  readonly from?: string;
  readonly message?: string | { readonly visible?: boolean };
  readonly placement?: number;
  readonly to?: string;
  readonly type?: number;
};

/** Mermaid の LINETYPE の番号。 */
const note = 2;
const activationStart = 17;
const activationEnd = 18;
const fragmentStarts: Readonly<Record<number, SequenceFragmentKind>> = {
  10: "loop",
  12: "alt",
  15: "opt",
  19: "parallel",
  27: "critical",
  30: "break",
};
const fragmentBranches = new Set([13, 20, 28]);
const fragmentEnds = new Set([11, 14, 16, 21, 29, 31]);
const arrowTypes: Readonly<Record<number, SequenceArrowType>> = {
  0: "sync",
  1: "reply",
  3: "solid-cross",
  4: "dotted-cross",
  5: "solid-line",
  6: "dotted-line",
  24: "solid-open-arrow",
  25: "dotted-open-arrow",
  33: "bidirectional-solid-arrow",
  34: "bidirectional-dotted-arrow",
};
const notePlacements = ["left-of", "right-of", "over"] as const;

/** 開いている枠か活性化。 */
type OpenContainer = {
  branches: SequenceFragmentBranch[];
  readonly extension: SequenceActivation | SequenceFragment;
  sectionId?: string;
};

/** 上から順に読み、枠の入れ子を、中のものの parentId と sectionId にする。 */
export function toSequenceItems(
  entries: readonly SequenceDbEntry[],
  firstParticipantId: string,
): Pick<SequenceDiagram, "extensions" | "messages"> {
  const reader = new SequenceItemReader(firstParticipantId);
  for (const entry of entries) reader.read(entry);
  return reader.finish();
}

class SequenceItemReader {
  readonly #extensions: SequenceExtension[] = [];
  readonly #firstParticipantId: string;
  readonly #messages: SequenceMessage[] = [];
  readonly #open: OpenContainer[] = [];
  #order = 0;

  constructor(firstParticipantId: string) {
    this.#firstParticipantId = firstParticipantId;
  }

  read(entry: SequenceDbEntry): void {
    const type = entry.type ?? -1;
    if (this.#readContainer(entry, type)) return;
    if (type === note) this.#extensions.push(this.#toNote(entry));
    else this.#messages.push(this.#toMessage(entry, type));
  }

  finish(): Pick<SequenceDiagram, "extensions" | "messages"> {
    if (this.#open.length > 0) throw toActivationError();
    return { extensions: this.#extensions, messages: this.#messages };
  }

  /** 枠か活性化の始まり・区切り・終わりなら読んで、true を返す。 */
  #readContainer(entry: SequenceDbEntry, type: number): boolean {
    const fragmentKind = fragmentStarts[type];
    const participantId = toSequenceTextId(entry.from ?? "");
    if (fragmentKind !== undefined)
      this.#start(fragmentKind, this.#firstParticipantId, toText(entry));
    else if (type === activationStart) this.#start("activation", participantId, "");
    else if (type === activationEnd) this.#end(participantId);
    else if (fragmentBranches.has(type)) this.#branch(toText(entry));
    else if (fragmentEnds.has(type)) this.#end();
    else return false;
    return true;
  }

  #start(kind: OpenContainer["extension"]["kind"], participantId: string, label: string): void {
    const extension = {
      ...this.#toPlace(),
      id: this.#toExtensionId(),
      kind,
      label,
      participantId,
    };
    this.#open.push({ branches: [], extension });
    this.#extensions.push(extension);
  }

  #branch(label: string): void {
    const container = this.#open.at(-1);
    if (container === undefined || container.extension.kind === "activation")
      throw toActivationError();
    const id = `branch_${container.branches.length + 1}`;
    container.branches.push({ id, label });
    container.sectionId = id;
  }

  /** participantId があれば活性化の終わり、なければ枠の終わり。 */
  #end(participantId?: string): void {
    const container = this.#open.pop();
    const isMatched =
      container !== undefined &&
      (participantId === undefined
        ? container.extension.kind !== "activation"
        : container.extension.kind === "activation" &&
          container.extension.participantId === participantId);
    if (!isMatched) throw toActivationError();
    const { branches, extension } = container;
    if (extension.kind === "activation" || !canHaveSequenceBranches(extension.kind)) return;
    this.#extensions[this.#extensions.indexOf(extension)] = { ...extension, branches };
  }

  #toNote(entry: SequenceDbEntry): SequenceNote {
    const participantId = toSequenceTextId(entry.from ?? "");
    const secondParticipantId = toSequenceTextId(entry.to ?? "");
    return {
      ...this.#toPlace(),
      id: this.#toExtensionId(),
      kind: "note",
      label: toText(entry),
      notePlacement: notePlacements[entry.placement ?? 2],
      participantId,
      ...(secondParticipantId === participantId ? {} : { secondParticipantId }),
    };
  }

  #toMessage(entry: SequenceDbEntry, type: number): SequenceMessage {
    const arrowType = arrowTypes[type];
    if (arrowType === undefined || (entry.centralConnection ?? 0) !== 0) {
      throw new Error(toUnsupportedMessage(type));
    }
    return {
      ...this.#toPlace(),
      fromParticipantId: toSequenceTextId(entry.from ?? ""),
      id: `message_${this.#messages.length + 1}`,
      label: toText(entry),
      toParticipantId: toSequenceTextId(entry.to ?? ""),
      type: arrowType,
    };
  }

  #toExtensionId(): string {
    return `extension_${this.#extensions.length + 1}`;
  }

  #toPlace(): Pick<SequenceMessage, "order" | "parentId" | "sectionId"> {
    const container = this.#open.at(-1);
    this.#order += 1;
    return {
      order: this.#order,
      parentId: container?.extension.id,
      sectionId: container?.sectionId,
    };
  }
}

function toText({ message }: SequenceDbEntry): string {
  return typeof message === "string"
    ? decodeMermaidText(message).replaceAll(/<br\s*\/?\s*>/giu, "\n")
    : "";
}

function toActivationError(): Error {
  return new Error(
    t(
      "活性化（activate や矢印の + と -）の始まりと終わりが、枠（alt など）やほかの活性化と入れ違いになっています。この書き方には、まだ対応していません。",
    ),
  );
}

function toUnsupportedMessage(type: number): string {
  const names: Readonly<Record<number, string>> = {
    22: t("背景に色を付ける rect"),
    23: t("背景に色を付ける rect"),
    32: "par_over",
  };
  return t("{0}には、まだ対応していません。", names[type] ?? t("この種類の矢印"));
}
