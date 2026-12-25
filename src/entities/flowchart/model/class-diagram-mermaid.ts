import { sortNotes, toClassNoteLine } from "./class-diagram-notes";
import {
  escapeHtmlTags,
  escapeMermaidText,
  escapeQuotedText,
  toLineBreakTags,
} from "./mermaid-text";
import {
  splitGenericName,
  toClassNamespaceTextIds,
  toClassTextIds,
} from "./class-diagram-text-ids";
import type { ClassDiagramNamespace } from "./text-diagram-types";
import type {
  ClassDiagramClass,
  ClassDiagramModel,
  ClassDiagramRelation,
  ClassDiagramRelationType,
  TextDiagram,
} from "./types";

export function generateClassDiagramMermaid(diagram: TextDiagram): string {
  const model = diagram.classModel;

  if (model === undefined) {
    return diagram.source.trimEnd();
  }

  const textIds = toClassTextIds(model.classes);

  return [
    ...toClassDiagramTitleLines(diagram.title),
    "classDiagram",
    ...toClassSectionLines(model, textIds),
    ...model.relations.toSorted(byOrder).map((relation) => toClassRelationLine(relation, textIds)),
    ...sortNotes(model.notes ?? []).map((note) => toClassNoteLine(note, textIds)),
  ].join("\n");
}

/**
 * クラスと枠の行。枠は、最初のクラスの場所に、中のクラスをまとめて書く。
 * Mermaid は枠の中に `<<interface>>` の行を読めないので、枠のすぐ後に書く。
 */
function toClassSectionLines(
  model: ClassDiagramModel,
  textIds: ReadonlyMap<string, string>,
): readonly string[] {
  const namespaces = new Map((model.namespaces ?? []).map((item) => [item.id, item] as const));
  const namespaceTextIds = toClassNamespaceTextIds(model.namespaces ?? [], textIds);
  const classes = model.classes.toSorted(byOrder);
  const writtenIds = new Set<string>();
  return classes.flatMap((classItem) => {
    const namespace = namespaces.get(classItem.namespaceId ?? "");
    if (namespace === undefined) return toClassLines(classItem, textIds);
    if (writtenIds.has(namespace.id)) return [];
    writtenIds.add(namespace.id);
    const members = classes.filter((item) => item.namespaceId === namespace.id);
    return toNamespaceLines(toNamespaceDeclaration(namespace, namespaceTextIds), members, textIds);
  });
}

function toNamespaceLines(
  declaration: string,
  members: readonly ClassDiagramClass[],
  textIds: ReadonlyMap<string, string>,
): readonly string[] {
  const blockLines = members.flatMap((item) => toClassBlockLines(item, textIds));
  return [
    `  ${declaration} {`,
    ...blockLines.map((line) => `  ${line}`),
    "  }",
    ...members.flatMap((item) => toStereotypeLines(item, textIds)),
  ];
}

export function toNamespaceDeclaration(
  { id, name }: ClassDiagramNamespace,
  textIds: ReadonlyMap<string, string>,
): string {
  const textId = textIds.get(id) ?? id;
  return name === textId || name.trim() === ""
    ? `namespace ${textId}`
    : `namespace ${textId}["${escapeHtmlTags(escapeQuotedText(name))}"]`;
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
  return [...toClassBlockLines(classItem, textIds), ...toStereotypeLines(classItem, textIds)];
}

function toClassBlockLines(
  classItem: ClassDiagramClass,
  textIds: ReadonlyMap<string, string>,
): readonly string[] {
  const textId = textIds.get(classItem.id) ?? classItem.id;
  const toMemberLines = (memberType: "attribute" | "method") =>
    (memberType === "attribute" ? classItem.attributes : classItem.methods)
      .toSorted(byOrder)
      .map((member) => `    ${toClassMemberLine(member, memberType)}`);
  return [
    `  ${toClassDeclaration(classItem, textId)} {`,
    ...toMemberLines("attribute"),
    ...toMemberLines("method"),
    "  }",
  ];
}

function toStereotypeLines(
  { id, stereotype }: ClassDiagramClass,
  textIds: ReadonlyMap<string, string>,
): readonly string[] {
  return stereotype === undefined || stereotype === "class"
    ? []
    : [`  <<${stereotype}>> ${textIds.get(id) ?? id}`];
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
