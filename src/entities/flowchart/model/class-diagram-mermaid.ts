import {
  escapeHtmlTags,
  escapeMermaidText,
  escapeQuotedText,
  toLineBreakTags,
} from "./mermaid-text";
import type {
  ClassDiagramClass,
  ClassDiagramRelation,
  ClassDiagramRelationType,
  TextDiagram,
} from "./types";

/** Mermaid のクラス名として、そのまま書ける名前。 */
const plainNamePattern = /^[\p{L}_][\p{L}\p{N}_]*(?:-[\p{L}\p{N}_]+)*$/u;
const genericNamePattern = /^([^~]+)(~.+~)$/u;
const generatedIdPattern = /^class_/u;
const reservedNames = new Set([
  "call",
  "callback",
  "class",
  "classDef",
  "click",
  "cssClass",
  "direction",
  "end",
  "href",
  "link",
  "namespace",
  "note",
  "style",
]);

export function generateClassDiagramMermaid(diagram: TextDiagram): string {
  const model = diagram.classModel;

  if (model === undefined) {
    return diagram.source.trimEnd();
  }

  const textIds = toClassTextIds(model.classes);

  return [
    ...toClassDiagramTitleLines(diagram.title),
    "classDiagram",
    ...model.classes.toSorted(byOrder).flatMap((classItem) => toClassLines(classItem, textIds)),
    ...model.relations.toSorted(byOrder).map((relation) => toClassRelationLine(relation, textIds)),
  ].join("\n");
}

/**
 * クラス図はタイトルをフロントマターに書く。C4 のコード図では、タイトルに図の種類と範囲を書くため
 * （c4model.com の Notation: 「Every diagram should have a title describing the diagram type and scope」）。
 * 読み込むと、このタイトルが図の名前になる。
 */
function toClassDiagramTitleLines(title: string): readonly string[] {
  return title.trim() === "" ? [] : ["---", toTitleLine(title), "---"];
}

/** フロントマターに書くタイトルの行。 */
export function toTitleLine(title: string): string {
  return `title: "${title.trim().replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

/**
 * Mermaid に書くクラスの名前を、クラスの ID ごとに決める。
 * 画面で作ったクラスは、表示する名前をそのまま使う。使えない名前や重なる名前は、ID と `["名前"]` に分けて書く。
 * ファイルから読んだクラスは、読んだときの名前を使い続ける。
 */
export function toClassTextIds(classes: readonly ClassDiagramClass[]): ReadonlyMap<string, string> {
  const textIds = new Map<string, string>();
  const used = new Set<string>();
  for (const classItem of classes.toSorted(byOrder)) {
    const name = splitGenericName(classItem.name).base;
    const candidate =
      generatedIdPattern.test(classItem.id) && isPlainName(name) && !used.has(name)
        ? name
        : classItem.id;
    const textId = toUnusedName(toPlainName(candidate), used);
    used.add(textId);
    textIds.set(classItem.id, textId);
  }
  return textIds;
}

function isPlainName(name: string): boolean {
  return plainNamePattern.test(name) && !reservedNames.has(name);
}

function toPlainName(name: string): string {
  if (isPlainName(name)) return name;
  const plain = name.replaceAll(/[^\p{L}\p{N}_]/gu, "_");
  return isPlainName(plain) ? plain : `_${plain}`;
}

function toUnusedName(name: string, used: ReadonlySet<string>): string {
  let index = 1;
  let unused = name;
  while (used.has(unused)) {
    index += 1;
    unused = `${name}_${index}`;
  }
  return unused;
}

/** `Box~T~` を、名前と型引数に分ける。 */
function splitGenericName(name: string): { readonly base: string; readonly generic: string } {
  const match = genericNamePattern.exec(name);
  return match === null ? { base: name, generic: "" } : { base: match[1], generic: match[2] };
}

function toClassDeclaration(classItem: ClassDiagramClass, textId: string): string {
  const { base, generic } = splitGenericName(classItem.name);
  // 名前が空なら ID だけを書く。Mermaid は空の引用符を読めない。
  return base === textId || classItem.name.trim() === ""
    ? `class ${textId}${generic}`
    : `class ${textId}["${escapeHtmlTags(escapeQuotedText(classItem.name))}"]`;
}

export function toClassLines(
  classItem: ClassDiagramClass,
  textIds: ReadonlyMap<string, string>,
): readonly string[] {
  const textId = textIds.get(classItem.id) ?? classItem.id;
  const lines = [`  ${toClassDeclaration(classItem, textId)} {`];

  classItem.attributes.toSorted(byOrder).forEach((member) => {
    lines.push(`    ${toClassMemberLine(member, "attribute")}`);
  });
  classItem.methods.toSorted(byOrder).forEach((member) => {
    lines.push(`    ${toClassMemberLine(member, "method")}`);
  });
  lines.push("  }");

  if (
    classItem.stereotype === "abstract" ||
    classItem.stereotype === "enumeration" ||
    classItem.stereotype === "interface"
  ) {
    lines.push(`  <<${classItem.stereotype}>> ${textId}`);
  }

  return lines;
}

function toClassMemberLine(
  member: {
    readonly isAbstract?: boolean;
    readonly isStatic?: boolean;
    readonly name: string;
    readonly type?: string;
    readonly visibility: "package" | "private" | "protected" | "public";
  },
  memberType: "attribute" | "method",
): string {
  const hasType = member.type !== undefined && member.type !== "";
  const abstractSuffix = member.isAbstract === true ? "*" : "";
  const staticSuffix = member.isStatic === true ? "$" : "";

  // メソッドの戻り値の型は「)」の後に空白を1つ置いて書く（Mermaid の書き方）。「: 型」と書くと、
  // Mermaid が自分で「 : 」を足すので「): : 型」と二重に表示される。
  const name = escapeMemberText(member.name);
  const type = escapeMemberText(member.type ?? "");
  return memberType === "method"
    ? `${visibilitySymbol[member.visibility]} ${toMethodSignature(name)}${hasType ? ` ${type}` : ""}${abstractSuffix}${staticSuffix}`
    : `${visibilitySymbol[member.visibility]} ${name}${hasType ? `: ${type}` : ""}${staticSuffix}`;
}

/** 波かっこは、クラスの中身の終わりと読まれるので置き換える。 */
function escapeMemberText(text: string): string {
  return escapeHtmlTags(escapeMermaidText(text)).replaceAll("{", "#123;").replaceAll("}", "#125;");
}

/** メソッドの名前に「(」がなければ「()」を足す。Mermaid は「(」のないメンバーを属性として読む。 */
function toMethodSignature(name: string): string {
  return name.includes("(") ? name : `${name}()`;
}

export function toClassRelationLine(
  relation: ClassDiagramRelation,
  textIds: ReadonlyMap<string, string>,
): string {
  const label =
    relation.label === undefined || relation.label === ""
      ? ""
      : ` : ${toLineBreakTags(escapeHtmlTags(escapeMermaidText(relation.label)).replaceAll(":", "#58;"))}`;
  const tokens = [
    textIds.get(relation.fromClassId) ?? relation.fromClassId,
    toQuotedLabel(relation.fromCardinality),
    toClassRelationOperator(relation.type),
    toQuotedLabel(relation.toCardinality),
    textIds.get(relation.toClassId) ?? relation.toClassId,
  ].filter((token) => token !== "");

  return `  ${tokens.join(" ")}${label}`;
}

function toClassRelationOperator(type: ClassDiagramRelationType): string {
  return classRelationOperatorByType[type];
}

const visibilitySymbol = {
  package: "~",
  private: "-",
  protected: "#",
  public: "+",
} as const;

const classRelationOperatorByType = {
  aggregation: "o--",
  association: "-->",
  composition: "*--",
  dependency: "..>",
  extension: "<|--",
  implementation: "<|..",
} as const satisfies Record<ClassDiagramRelationType, string>;

function toQuotedLabel(label: string | undefined): string {
  return label === undefined || label === "" ? "" : `"${escapeQuotedText(label)}"`;
}

function byOrder(left: { readonly order: number }, right: { readonly order: number }): number {
  return left.order - right.order;
}
