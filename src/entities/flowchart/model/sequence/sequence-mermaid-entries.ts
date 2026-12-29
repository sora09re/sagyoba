/** テストで使う、シーケンス図を mermaid のパーサーで読み直して比べるための並び。 */
import { parseMermaidImport } from "../../../../shared/lib/diagram-core";
import { toSequenceFragmentKind } from "./sequence-fragment-kinds";
import type { SequenceTreeNode } from "./sequence-fragment-tree";

type Entry = readonly unknown[];

type ParsedEntry = {
  readonly from?: string;
  readonly message?: unknown;
  /** ノートだけが持つ。mermaid の PLACEMENT（0: left of、1: right of、2: over）。 */
  readonly placement?: number;
  readonly to?: string;
  readonly type?: number;
};

/** mermaid の PLACEMENT の番号と、モデルの置き方の対応。 */
const notePlacementByNumber = ["left-of", "right-of", "over"] as const;

type SequenceDb = { readonly getMessages: () => readonly ParsedEntry[] };

/** mermaid の LINETYPE。枠の始まり・区切り・終わり。 */
const blockTypeByKind = {
  alt: { branch: 13, end: 14, start: 12 },
  break: { branch: undefined, end: 31, start: 30 },
  critical: { branch: 28, end: 29, start: 27 },
  loop: { branch: undefined, end: 11, start: 10 },
  opt: { branch: undefined, end: 16, start: 15 },
  parallel: { branch: 20, end: 21, start: 19 },
} as const;
const blockTypes = new Set<number>(
  Object.values(blockTypeByKind).flatMap((types) =>
    [types.start, types.branch, types.end].filter((type) => type !== undefined),
  ),
);

/** mermaid が読み取った、メッセージ・ノート・枠の始まり・区切り・終わりの並び。 */
export async function parseSequenceEntries(code: string): Promise<readonly Entry[]> {
  const { parsed } = await parseMermaidImport(code);
  const { db } = parsed;

  if (!isSequenceDb(db)) {
    throw new Error(`Mermaid did not read a sequence diagram:\n${code}`);
  }

  return db.getMessages().flatMap((entry) => toParsedEntry(entry));
}

function toParsedEntry(entry: ParsedEntry): readonly Entry[] {
  const text = typeof entry.message === "string" ? entry.message : "";

  if (entry.type !== undefined && blockTypes.has(entry.type)) {
    return [["block", entry.type, text]];
  }

  if (entry.from === undefined || typeof entry.message !== "string") {
    return [];
  }

  return entry.placement === undefined
    ? [[entry.from, entry.to, text]]
    : [[entry.from, entry.to, text, notePlacementByNumber[entry.placement] ?? entry.placement]];
}

function isSequenceDb(db: object): db is SequenceDb {
  return "getMessages" in db;
}

/** モデルの木から、mermaid が読み取るはずの並びを作る（書き出したコードは使わない）。 */
export function toExpectedSequenceEntries(nodes: readonly SequenceTreeNode[]): readonly Entry[] {
  return nodes.flatMap((node) => toExpectedEntries(node));
}

function toExpectedEntries(node: SequenceTreeNode): readonly Entry[] {
  if (node.type === "message") {
    return [
      [
        toMermaidId(node.item.fromParticipantId),
        toMermaidId(node.item.toParticipantId),
        toText(node.item.label),
      ],
    ];
  }

  if (node.type === "note") {
    const isOver = node.item.notePlacement === "over" || node.item.notePlacement === undefined;
    const second = isOver ? (node.item.secondParticipantId ?? node.item.participantId) : undefined;

    return [
      [
        toMermaidId(node.item.participantId),
        toMermaidId(second ?? node.item.participantId),
        toText(node.item.label),
        node.item.notePlacement ?? "over",
      ],
    ];
  }

  return toBlockEntries(node);
}

function toBlockEntries(node: Extract<SequenceTreeNode, { type: "container" }>): readonly Entry[] {
  const kind = toSequenceFragmentKind(node.item.kind);
  const children = (section: (typeof node.sections)[number]) =>
    toExpectedSequenceEntries(section.children);

  if (kind === undefined) {
    return node.sections.flatMap((section) => children(section));
  }

  const types = blockTypeByKind[kind];

  return [
    ...node.sections.flatMap((section, position) =>
      toSectionEntries(
        ["block", position === 0 ? types.start : types.branch, toText(section.label)],
        children(section),
      ),
    ),
    ["block", types.end, ""],
  ];
}

function toSectionEntries(header: Entry, body: readonly Entry[]): readonly Entry[] {
  return [header, ...body];
}

function toMermaidId(id: string): string {
  return id.replaceAll("-", "_");
}

function toText(value: string): string {
  return value.trim();
}
