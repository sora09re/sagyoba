import { isErReservedWord } from "./er-diagram-mermaid";
import {
  accessibilityPattern,
  classDefPattern,
  commentPattern,
  inlineClassPattern,
  keepTargets,
  quotedTextPattern,
} from "./flowchart-file-kept-lines";
import { removeMindmapArrangementLines } from "./mindmap-arrangement";
import type { SequenceDiagram, TextDiagram } from "./types";

type DiagramType = Exclude<(SequenceDiagram | TextDiagram)["type"], "mindmap">;
/** 前のテキストに書かれた名前から、今の名前を引く。消えたものは undefined。 */
type ToKey = (rawName: string) => string | undefined;
type LineKeeper = (line: string, toKey: ToKey) => readonly string[];

const directionPattern = /^\s*direction\s+(?:TB|TD|BT|LR|RL)\s*;?\s*$/u;

const namespacePattern = /^\s*namespace\s.*\{\s*$/u;

/** 対象の前・対象（「,」区切り）・後に分ける書き方。 */
const targetPatterns: Readonly<Record<DiagramType, readonly RegExp[]>> = {
  class: [
    /^(\s*style\s+)(\S+)(\s.*)$/u,
    /^(\s*cssClass\s+")([^"]+)(".*)$/u,
    /^(\s*(?:callback|click|link)\s+)(\S+)(\s.*)$/u,
  ],
  er: [/^(\s*(?:class|style)\s+)(\S+)(\s.*)$/u],
  sequence: [/^(\s*(?:details|links?|properties)\s+)([^:]+)(:.*)$/u],
  state: [/^(\s*(?:class|click|style)\s+)(\S+)(\s.*)$/u],
};
const otherPatterns: Readonly<Record<DiagramType, readonly RegExp[]>> = {
  class: [classDefPattern],
  er: [classDefPattern],
  sequence: [/^\s*title(?:\s|:)/u],
  state: [classDefPattern, /^\s*(?:hide\s+empty\s+description|scale\s+\d+\s+width)\s*$/u],
};

type KeptLines = {
  readonly footer: readonly string[];
  /** 図の種類の行のすぐ後に書く行。 */
  readonly header: readonly string[];
};

/** 図が持たない行のうち、前のテキストから引き継ぐもの。消えたものだけを指す行は除く。 */
export function toKeptDiagramLines(
  previousText: string,
  type: DiagramType | "mindmap",
  toKey: ToKey,
): KeptLines {
  if (type === "mindmap") return toKeptMindmapLines(previousText);
  const lines = toStatementLines(previousText, type);
  const keepers: readonly LineKeeper[] = [
    (line) => (otherPatterns[type].some((pattern) => pattern.test(line)) ? [line] : []),
    ...targetPatterns[type].map(
      (pattern): LineKeeper =>
        (line, resolve) =>
          keepTargets(pattern.exec(line), (rawName) => toWritableKey(resolve(rawName), type, line)),
    ),
    ...(type === "sequence" ? [] : [toInlineClassKeeper(type)]),
  ];

  return {
    footer: [
      ...(previousText.match(accessibilityPattern) ?? []),
      ...lines.flatMap(({ text }) =>
        commentPattern.test(text) ? [text] : keepers.flatMap((keep) => keep(text, toKey)),
      ),
    ],
    header: lines
      .filter(({ depth, text }) => depth === 0 && directionPattern.test(text))
      .map(({ text }) => text),
  };
}

/** マインドマップの行は、コメントのほかはどれもトピックなので、「direction LR」なども図の中身になる。 */
function toKeptMindmapLines(previousText: string): KeptLines {
  const lines = removeMindmapArrangementLines(previousText).split(/\r?\n/u);
  return { footer: lines.filter((line) => commentPattern.test(line)), header: [] };
}

type StatementLine = { readonly depth: number; readonly text: string };

/**
 * 文の行を、波かっこの深さと一緒に並べる。クラスとエンティティの中の行は、文ではないので除く。
 * クラス図の枠（namespace）の中の行は文なので、枠の波かっこは深さに数えない。
 */
function toStatementLines(text: string, type: DiagramType): readonly StatementLine[] {
  // 開いている波かっこ。数は、中の行の深さに足す分。
  const openBlocks: number[] = [];
  const toDepth = () => openBlocks.reduce((sum, weight) => sum + weight, 0);
  const lines = text.split(/\r?\n/u).map((line) => {
    if (commentPattern.test(line)) return { depth: toDepth(), text: line };
    if (line.trim() === "}") openBlocks.pop();
    const statement = { depth: toDepth(), text: line };
    if (line.trimEnd().endsWith("{")) {
      openBlocks.push(type === "class" && namespacePattern.test(line) ? 0 : 1);
    }
    return statement;
  });
  return type === "state"
    ? lines
    : lines.filter((line) => line.depth === 0 || commentPattern.test(line.text));
}

/** 箱の行は書き直すので、箱に付いた `:::名前` は別の行にして残す。 */
function toInlineClassKeeper(type: DiagramType): LineKeeper {
  return (line, toKey) =>
    [...line.replaceAll(quotedTextPattern, "").matchAll(inlineClassPattern)].flatMap(
      ([, rawName, classNames]) => {
        const key = toWritableKey(toKey(rawName), type, line);
        if (key === undefined) return [];
        return [toClassLine(type, key, classNames)];
      },
    );
}

/** stateDiagram の `class` は英数字の ID しか読めないので、`:::` のまま書く。 */
function toClassLine(type: DiagramType, key: string, classNames: string): string {
  if (type === "state") return `  ${key}:::${classNames}`;
  return type === "class" ? `  cssClass "${key}" ${classNames}` : `  class ${key} ${classNames}`;
}

/**
 * 色やリンクの行には、箱の行では使える名前でも書けないものがある。書くとファイル全体が読めなくなるので、残さない。
 * classDiagram の `style` は英数字の名前だけ、erDiagram は引用符のいらない名前だけを読める。
 */
function toWritableKey(
  key: string | undefined,
  type: DiagramType,
  line: string,
): string | undefined {
  if (key === undefined) return key;
  if (type === "class" && /^\s*style\s/u.test(line)) {
    return /^\w+$/u.test(key) ? key : undefined;
  }
  const isPlainName = /^[\p{L}_][\p{L}\p{N}_]*$/u.test(key) && !isErReservedWord(key);
  return type === "er" && !isPlainName ? undefined : key;
}
