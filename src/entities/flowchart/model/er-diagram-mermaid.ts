import { escapeQuotedText, toLineBreakTags } from "./mermaid-text";
import type {
  ErDiagramCardinality,
  ErDiagramEntity,
  ErDiagramRelationship,
  TextDiagram,
} from "./types";

/** erDiagram の文や多重度として読まれる言葉。名前に使うときは引用符で囲む。 */
const reservedWords = new Set([
  "accdescr",
  "acctitle",
  "class",
  "classdef",
  "direction",
  "erdiagram",
  "many",
  "one",
  "only",
  "optionally",
  "style",
  "title",
  "to",
  "u",
  "zero",
]);

export function isErReservedWord(name: string): boolean {
  return reservedWords.has(name.toLowerCase());
}

export function generateErDiagramMermaid(diagram: TextDiagram): string {
  const model = diagram.erModel;

  if (model === undefined) {
    return diagram.source.trimEnd();
  }

  const textNames = toErTextNames(model.entities);

  return [
    "erDiagram",
    ...model.relationships
      .toSorted(byOrder)
      .map((relationship) => toErRelationshipLine(relationship, textNames)),
    ...model.entities.toSorted(byOrder).flatMap((entity) => toErEntityLines(entity, textNames)),
  ].join("\n");
}

/** Mermaid に書くエンティティの名前。同じ名前は1つのエンティティと読まれるので、番号を付けて分ける。 */
export function toErTextNames(entities: readonly ErDiagramEntity[]): ReadonlyMap<string, string> {
  const textNames = new Map<string, string>();
  const used = new Set<string>();
  for (const entity of entities.toSorted(byOrder)) {
    const name = entity.name.trim() || "entity";
    let textName = name;
    for (let index = 2; used.has(textName); index += 1) textName = `${name}_${index}`;
    used.add(textName);
    textNames.set(entity.id, textName);
  }
  return textNames;
}

export function toErRelationshipLine(
  relationship: ErDiagramRelationship,
  textNames: ReadonlyMap<string, string>,
): string {
  const from = toErEntityName(
    textNames.get(relationship.fromEntityId) ?? relationship.fromEntityId,
  );
  const to = toErEntityName(textNames.get(relationship.toEntityId) ?? relationship.toEntityId);
  const connector = relationship.identifying === true ? "--" : "..";

  return `  ${from} ${toErCardinality(relationship.fromCardinality, "left")}${connector}${toErCardinality(relationship.toCardinality, "right")} ${to} : "${escapeQuotedText(toLineBreakTags(relationship.label))}"`;
}

export function toErEntityLines(
  entity: ErDiagramEntity,
  textNames: ReadonlyMap<string, string>,
): readonly string[] {
  const textName = textNames.get(entity.id) ?? entity.name;
  const aliasText = entity.alias ?? (textName === entity.name ? "" : entity.name);
  const alias = aliasText === "" ? "" : ` ["${escapeQuotedText(aliasText)}"]`;
  const lines = [`  ${toErEntityName(textName)}${alias} {`];

  entity.attributes.toSorted(byOrder).forEach((attribute) => {
    const key = attribute.key === undefined ? "" : ` ${attribute.key}`;
    const comment = attribute.nullable === true ? "nullable" : attribute.comment;
    const nullable =
      comment !== undefined && comment !== "" ? ` "${escapeQuotedText(comment)}"` : "";

    lines.push(`    ${toErWord(attribute.type)} ${toErWord(attribute.name)}${key}${nullable}`);
  });
  lines.push("  }");

  return lines;
}

function toErCardinality(cardinality: ErDiagramCardinality, side: "left" | "right"): string {
  const symbol = erCardinalityByType[cardinality];
  return side === "right" ? symbol : symbol.split("").toReversed().join("").replace("{", "}");
}

function toErEntityName(name: string): string {
  if (/^[A-Za-z_][A-Za-z0-9_]*$/u.test(name) && !isErReservedWord(name)) return name;
  // Mermaid は、引用符の中でも「%」と「\」を読めない。
  return `"${escapeQuotedText(name).replaceAll("%", "#37;").replaceAll("\\", "#92;")}"`;
}

/** 属性の型と名前は引用符で囲めないので、使えない文字を「_」にする。 */
function toErWord(text: string): string {
  const word = text.trim().replaceAll(/[^\p{L}\p{N}_()[\]-]/gu, "_");
  return /^[\p{L}_]/u.test(word) ? word : `_${word}`;
}

function byOrder(left: { readonly order: number }, right: { readonly order: number }): number {
  return left.order - right.order;
}

const erCardinalityByType = {
  one: "||",
  "one-or-more": "|{",
  "zero-or-more": "o{",
  "zero-or-one": "o|",
} as const satisfies Record<ErDiagramCardinality, string>;
