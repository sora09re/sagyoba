import { t } from "../../../shared/lib/i18n";
import type {
  ClassDiagramNamespace,
  ClassDiagramNote,
  ClassDiagram,
  ClassDiagramClass,
  ClassDiagramMember,
  ClassDiagramRelation,
  ClassDiagramRelationType,
} from "./class-diagram-types";
import type { ClassDB } from "mermaid/dist/diagrams/class/classDb.js";
import type {
  ClassMember,
  ClassNode,
  ClassNote,
  ClassRelation,
  NamespaceNode,
} from "mermaid/dist/diagrams/class/classTypes.js";
import { layoutImportedClassDiagram } from "./class-diagram-layout";
import { readNoteLineBreaks, toClassNoteTextIds } from "./class-diagram-notes";
import { toClassTextIds, toImportedNamespaceId } from "./class-diagram-text-ids";
import { decodeMermaidText, parseMermaidImport } from "../../../shared/lib/mermaid";

export const untitledClassDiagramTitle = t("インポートしたクラス図");

/** classDiagram だけを読み込む（HTML に埋め込む図で使う）。ほかの図は理由を添えてエラーにする。 */
export async function importClassMermaid(source: string): Promise<ClassDiagram> {
  const { parsed, code } = await parseMermaidImport(source);
  if (parsed.type === "class" || parsed.type === "classDiagram")
    return importClassDatabase(parsed.db, code);
  throw new Error(t("classDiagram のコードを入力してください。"));
}

/**
 * Mermaid の classDiagram を、キャンバスで編集できるクラス図にする。
 * C4 のコード図（c4model.com の Code diagram）もこの形で読み込む。
 * sagyoba のクラス図のモデルにないもの（入れ子の枠）は、黙って捨てずにエラーにする。
 */
export function importClassDatabase(db: object, source: string): ClassDiagram {
  if (!isClassDb(db)) throw new Error(t("クラス図のデータを読み取れませんでした。"));
  const classNodes = [...db.getClasses().values()];
  const noteItems = [...db.getNotes().values()];
  if (classNodes.length === 0 && noteItems.length === 0) {
    throw new Error(t("クラスがある classDiagram を入力してください。"));
  }
  const namespaceItems = [...db.getNamespaces().values()];
  if (namespaceItems.some(({ parent }) => parent !== undefined)) {
    throw new Error(t("クラス図の枠の中の枠（入れ子の namespace）はまだインポートできません。"));
  }
  const classes = classNodes.map((node, index) => toClass(node, index));
  const now = new Date().toISOString();

  return layoutImportedClassDiagram(
    {
      id: crypto.randomUUID(),
      title: db.getDiagramTitle() || untitledClassDiagramTitle,
      type: "class",
      createdAt: now,
      updatedAt: now,
      classModel: {
        classes,
        ...(noteItems.length === 0 ? {} : { notes: toNotes(noteItems, classes) }),
        ...(namespaceItems.length === 0 ? {} : { namespaces: toNamespaces(namespaceItems) }),
        relations: db.getRelations().map((relation, index) => toRelation(relation, index)),
      },
    },
    source,
  );
}

/** 付箋だけが入った枠は、囲むクラスがないので読まない。 */
function toNamespaces(items: readonly NamespaceNode[]): readonly ClassDiagramNamespace[] {
  return items
    .filter(({ classes }) => classes.size > 0)
    .map(({ id, label }, index) => ({
      id: toImportedNamespaceId(id),
      name: decodeMermaidText(label).trim(),
      order: index + 1,
    }));
}

/**
 * 付箋の ID には、位置の行で使う名前（`note:<クラスの名前>` など）を使う。
 * Mermaid と同じく、ないクラスを指す付箋は、どこにも付けない付箋として読む。
 */
function toNotes(
  noteItems: readonly ClassNote[],
  classes: readonly ClassDiagramClass[],
): readonly ClassDiagramNote[] {
  const classIds = new Set(classes.map((classItem) => classItem.id));
  const notes = noteItems.map((note, index): ClassDiagramNote => {
    const text = decodeMermaidText(readNoteLineBreaks(note.text)).trim();
    return {
      ...(classIds.has(note.class) ? { classId: note.class } : {}),
      id: note.id,
      order: index + 1,
      text,
    };
  });
  const textIds = toClassNoteTextIds(notes, toClassTextIds(classes));
  return notes.map(({ id, ...note }) => Object.assign(note, { id: textIds.get(id) ?? id }));
}

function toClass(node: ClassNode, index: number): ClassDiagramClass {
  return {
    id: node.id,
    name: toClassName(node),
    ...(node.parent === undefined ? {} : { namespaceId: toImportedNamespaceId(node.parent) }),
    stereotype: toStereotype(node.annotations),
    attributes: node.members.map((member, memberIndex) =>
      toAttribute(member, `${node.id}_attribute_${memberIndex}`, memberIndex),
    ),
    methods: node.methods.map((member, memberIndex) =>
      toMethod(member, `${node.id}_method_${memberIndex}`, memberIndex),
    ),
    order: index + 1,
  };
}

/** 型引数は `Box~T~` の形で名前に残す。書き出すと、もとの書き方に戻る。 */
function toClassName(node: ClassNode): string {
  const label = decodeMermaidText(node.label || node.id);
  return node.type === "" || label !== node.id ? label : `${label}~${node.type}~`;
}

function toStereotype(annotations: readonly string[]): ClassDiagramClass["stereotype"] {
  const [annotation, ...others] = annotations;
  if (annotation === undefined) return "class";
  if (others.length > 0) throw new Error(t("1つのクラスに付けられるステレオタイプは1つだけです。"));
  if (annotation === "interface" || annotation === "abstract" || annotation === "enumeration") {
    return annotation;
  }
  throw new Error(t("未対応のステレオタイプです: <<{0}>>", annotation));
}

/**
 * 属性は「名前: 型」で書く（sagyoba の書き出しの形）。「: 」がなければ、全体を名前にする。
 * Mermaid は可視性を外した残りを id に入れ、先頭の空白を1つ残すので、前後の空白を取る。
 */
function toAttribute(member: ClassMember, id: string, index: number): ClassDiagramMember {
  const text = decodeMermaidText(member.id.trim());
  const separator = text.indexOf(":");
  const name = separator === -1 ? text : text.slice(0, separator).trim();
  const type = separator === -1 ? "" : text.slice(separator + 1).trim();

  return {
    id,
    name,
    ...(type === "" ? {} : { type }),
    visibility: toVisibility(member.visibility),
    ...toClassifier(member.classifier),
    order: index + 1,
  };
}

/** メソッドは、名前に引数を含め（「save(diagram: Diagram)」）、戻り値の型を型にする。 */
function toMethod(member: ClassMember, id: string, index: number): ClassDiagramMember {
  const returnType = decodeMermaidText(member.returnType.trim());

  return {
    id,
    name: decodeMermaidText(`${member.id.trim()}(${member.parameters.trim()})`),
    ...(returnType === "" ? {} : { type: returnType }),
    visibility: toVisibility(member.visibility),
    ...toClassifier(member.classifier),
    order: index + 1,
  };
}

/** 可視性を書かないメンバーは public にする（書き出しでは「+」を付ける）。 */
function toVisibility(visibility: string): ClassDiagramMember["visibility"] {
  if (visibility === "-") return "private";
  if (visibility === "#") return "protected";
  if (visibility === "~") return "package";
  return "public";
}

function toClassifier(classifier: string): Pick<ClassDiagramMember, "isAbstract" | "isStatic"> {
  if (classifier === "$") return { isStatic: true };
  if (classifier === "*") return { isAbstract: true };
  return {};
}

/** Mermaid の relationType（classDb の AGGREGATION〜LOLLIPOP）と lineType（LINE・DOTTED_LINE）。 */
const aggregation = 0;
const extension = 1;
const composition = 2;
const dependency = 3;
const dottedLine = 1;

/**
 * 関係の向きは、sagyoba の書き出しの演算子（-->、..>、o--、*--、<|--、<|..）に合わせる。
 * 印が右にある書き方（--|>、--o など）は、元と先を入れ替えて同じ関係にする。
 */
function toRelation(relation: ClassRelation, index: number): ClassDiagramRelation {
  const { type1, type2, lineType } = relation.relation;
  const isDotted = lineType === dottedLine;
  const left = toEndpoint(relation.id1, relation.relationTitle1);
  const right = toEndpoint(relation.id2, relation.relationTitle2);
  const resolved =
    resolveRelation(toMarker(type1), toMarker(type2), isDotted, left, right) ??
    unsupportedRelation(relation);
  // ラベルのない関係では、Mermaid は title を持たない。
  const label = decodeMermaidText((relation.title as string | undefined)?.trim() ?? "");

  return {
    id: `import_relation_${index}`,
    fromClassId: resolved.from.classId,
    toClassId: resolved.to.classId,
    type: resolved.type,
    ...(label === "" ? {} : { label }),
    ...(resolved.from.cardinality === "" ? {} : { fromCardinality: resolved.from.cardinality }),
    ...(resolved.to.cardinality === "" ? {} : { toCardinality: resolved.to.cardinality }),
    order: index + 1,
  };
}

type RelationEndpoint = { readonly cardinality: string; readonly classId: string };

/** 多重度。Mermaid は多重度のない側を "none" にする。 */
function toEndpoint(classId: string, cardinality: string | undefined): RelationEndpoint {
  const value = decodeMermaidText(cardinality?.trim() ?? "");

  return { classId, cardinality: value === "none" ? "" : value };
}

/** 関係の片側の印。Mermaid は印がない側を "none" にする。 */
function toMarker(value: number | string): number | undefined {
  return typeof value === "number" ? value : undefined;
}

type ResolvedRelation = {
  readonly from: RelationEndpoint;
  readonly to: RelationEndpoint;
  readonly type: ClassDiagramRelationType;
};

function resolveRelation(
  leftMarker: number | undefined,
  rightMarker: number | undefined,
  isDotted: boolean,
  left: RelationEndpoint,
  right: RelationEndpoint,
): ResolvedRelation | undefined {
  if (leftMarker !== undefined && rightMarker !== undefined) return undefined;
  // 矢印（dependency）は印のある側が先になる。ほかの印（継承、集約など）は印のある側が元になる。
  const [marker, markerSide, otherSide] =
    leftMarker === undefined ? [rightMarker, right, left] : [leftMarker, left, right];
  if (marker === dependency) {
    return { from: otherSide, to: markerSide, type: isDotted ? "dependency" : "association" };
  }
  const type = toMarkedRelationType(marker, isDotted);
  return type === undefined ? undefined : { from: markerSide, to: otherSide, type };
}

function toMarkedRelationType(
  marker: number | undefined,
  isDotted: boolean,
): ClassDiagramRelationType | undefined {
  if (marker === extension) return isDotted ? "implementation" : "extension";
  if (isDotted) return undefined;
  if (marker === aggregation) return "aggregation";
  if (marker === composition) return "composition";
  return undefined;
}

function unsupportedRelation(relation: ClassRelation): never {
  throw new Error(
    t(
      "未対応の関係です: {0} と {1}。-->、..>、o--、*--、<|--、<|.. のどれかで書いてください。",
      relation.id1,
      relation.id2,
    ),
  );
}

function isClassDb(db: object): db is ClassDB {
  return (
    "getClasses" in db &&
    typeof db.getClasses === "function" &&
    "getRelations" in db &&
    typeof db.getRelations === "function" &&
    "getNotes" in db &&
    typeof db.getNotes === "function"
  );
}
