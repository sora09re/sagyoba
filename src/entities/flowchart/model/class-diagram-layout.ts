import { arrangeCompact } from "./compact-layout";
import { readLayoutComments, writeLayoutComments } from "./layout-comments";
import type {
  ClassDiagramClass,
  ClassDiagramModel,
  TextDiagram,
  TextDiagramPosition,
} from "./types";

/** キャンバスのクラスの箱の幅と高さの見積もり。キャンバスの CSS（.class-node）と合わせる。 */
const classMinWidth = 200;
const classMaxWidth = 360;
const classInlinePadding = 40;
const classHeaderHeight = 44;
const classStereotypeHeight = 16;
const classSectionHeight = 30;
const classMemberHeight = 22;
const rootMargin = 80;

/** 位置が保存されていないクラス（テンプレートなど）は、並び順から決めた位置に置く。 */
export function toClassPosition(classItem: ClassDiagramClass): TextDiagramPosition {
  return (
    classItem.position ?? {
      x: 32 + ((classItem.order - 1) % 2) * 288,
      y: 64 + Math.floor((classItem.order - 1) / 2) * 226,
    }
  );
}

/** クラスの箱のおおよその大きさ。自動で並べるときに使う（キャンバスでは実際の大きさを測る）。 */
export function toClassNodeSize(classItem: ClassDiagramClass): {
  readonly height: number;
  readonly width: number;
} {
  const members = [...classItem.attributes, ...classItem.methods];
  const texts = [
    classItem.name,
    ...members.map(
      (member) => `+ ${member.name}${member.type === undefined ? "" : ` ${member.type}`}`,
    ),
  ];
  const width = Math.min(
    classMaxWidth,
    Math.max(
      classMinWidth,
      Math.max(...texts.map((text) => toTextWidth(text))) + classInlinePadding,
    ),
  );
  const sections = classItem.stereotype === "enumeration" ? 1 : 2;
  const stereotype =
    classItem.stereotype === undefined || classItem.stereotype === "class"
      ? 0
      : classStereotypeHeight;
  const height =
    classHeaderHeight +
    stereotype +
    sections * classSectionHeight +
    Math.max(sections, members.length) * classMemberHeight;
  return { height, width };
}

/**
 * クラスを dagre で上から下へ並べる。継承・実装は親を上に置くため、Mermaid と同じく親から子へ向きをそろえる。
 * 継承・実装が無い図（状態の型の図など）は、縦に長くなりすぎないよう、横向きや折り返した並べ方も比べて選ぶ。
 * 位置だけを変え、ほかの中身は変えない。
 */
export function layoutClassDiagram(diagram: TextDiagram): TextDiagram {
  const model = diagram.classModel;
  if (model === undefined || model.classes.length === 0) return diagram;
  const positions = arrangeClasses(model);
  return {
    ...diagram,
    classModel: {
      ...model,
      classes: model.classes.map((classItem) => withPosition(classItem, positions)),
    },
  };
}

/**
 * 読み込んだクラス図を並べる。位置の行（`%% layout <クラスの ID> <x> <y>`）があるクラスはその位置に置き、
 * ないクラスは自動で並べた位置に置く。
 */
export function layoutImportedClassDiagram(diagram: TextDiagram, code: string): TextDiagram {
  return applyClassPositions(layoutClassDiagram(diagram), readLayoutComments(code));
}

/** 位置が分かっているクラスだけ、その位置に置く。ほかのクラスは今の位置のまま。 */
export function applyClassPositions(
  diagram: TextDiagram,
  positions: ReadonlyMap<string, TextDiagramPosition>,
): TextDiagram {
  const model = diagram.classModel;
  if (model === undefined || positions.size === 0) return diagram;
  return {
    ...diagram,
    classModel: {
      ...model,
      classes: model.classes.map((classItem) => withPosition(classItem, positions)),
    },
  };
}

function arrangeClasses(model: ClassDiagramModel): ReadonlyMap<string, TextDiagramPosition> {
  const classes = model.classes.toSorted((left, right) => left.order - right.order);
  const boxes = classes.map((classItem) => {
    const size = toClassNodeSize(classItem);
    return { height: size.height, id: classItem.id, width: size.width };
  });
  const known = new Set(boxes.map((box) => box.id));
  // 演算子の左（from）が、継承・実装・集約・合成では親や全体になる。上に置くため、from から to へ向ける。
  const edges = model.relations
    .toSorted((left, right) => left.order - right.order)
    .filter((relation) => known.has(relation.fromClassId) && known.has(relation.toClassId))
    .map((relation) => ({
      id: relation.id,
      // 線の名前と、両端の「1」「many」を、重ならずに縦に並べられる高さ。
      labelHeight:
        20 *
        Math.max(
          1,
          [relation.label, relation.fromCardinality, relation.toCardinality].flatMap((text) =>
            text === undefined || text === "" ? [] : text.split("\n"),
          ).length,
        ),
      labelWidth: 48,
      source: relation.fromClassId,
      target: relation.toClassId,
    }));
  // 継承と実装があれば、親を上に置く決まりを守るため、上から下の向きのまま並べる。
  const reshapable = !model.relations.some(
    (relation) => relation.type === "extension" || relation.type === "implementation",
  );
  const sizes = new Map(boxes.map((box) => [box.id, box] as const));
  const centers = arrangeCompact(boxes, edges, {
    direction: "TB",
    edgesep: 24,
    nodesep: 64,
    ranksep: 88,
    rotatable: reshapable,
    wrappable: reshapable,
  });
  return new Map(
    [...centers].map(([id, center]) => {
      const size = sizes.get(id) ?? { height: 0, width: 0 };
      return [
        id,
        {
          x: Math.round(center.x - size.width / 2 + rootMargin),
          y: Math.round(center.y - size.height / 2 + rootMargin),
        },
      ] as const;
    }),
  );
}

/** 文字の幅をおおまかに見積もる。全角は半角の倍とする。 */
function toTextWidth(text: string): number {
  let width = 0;
  for (const character of text) width += (character.codePointAt(0) ?? 0) > 0xff ? 14 : 7.5;
  return width;
}

/** Mermaid のコードの位置の行を、クラスの今の位置で書き直す。ほかの行はそのまま残す。 */
export function writeClassLayoutComments(code: string, diagram: TextDiagram): string {
  return writeLayoutComments(
    code,
    (diagram.classModel?.classes ?? [])
      .toSorted((left, right) => left.order - right.order)
      .flatMap((classItem) =>
        classItem.position === undefined
          ? []
          : [{ id: classItem.id, position: classItem.position }],
      ),
  );
}

function withPosition(
  classItem: ClassDiagramClass,
  positions: ReadonlyMap<string, TextDiagramPosition>,
): ClassDiagramClass {
  const position = positions.get(classItem.id);
  return position === undefined ? classItem : { ...classItem, position };
}
