import {
  arrangeCompact,
  type CompactBox,
  type CompactEdge,
} from "../../../shared/lib/compact-layout";
import { toClassNodeSize } from "./class-diagram-geometry";
import { classNamespacePadding } from "./class-diagram-namespaces";
import { sortNotes, toClassNoteLinkId, toClassNoteSize } from "./class-diagram-notes";
import type { ClassDiagramClass, ClassDiagramModel } from "./class-diagram-types";
import type { BoxPosition } from "../../../shared/lib/box-geometry";
import { byOrder } from "../../../shared/lib/ordered-items";

const rootMargin = 80;

type Positions = ReadonlyMap<string, BoxPosition>;

/** 並べる箱。枠なら、中のクラスの位置（箱の左上から）を持つ。 */
type ArrangedBox = CompactBox & { readonly positions: Positions };

/**
 * クラスと付箋の位置（左上）を決める。枠の中は、その中だけで並べてから、1つの箱として外側に並べる。
 */
export function arrangeClasses(model: ClassDiagramModel): Positions {
  const classes = model.classes.toSorted(byOrder);
  const edges = toEdges(model);
  const framedIds = new Set((model.namespaces ?? []).map(({ id }) => id));
  const frames = (model.namespaces ?? []).flatMap(({ id }) => {
    const members = classes.filter(({ namespaceId }) => namespaceId === id);
    return members.length === 0 ? [] : [toFrameBox(model, id, members, edges)];
  });
  const freeClasses = classes.filter(({ namespaceId }) => !framedIds.has(namespaceId ?? ""));
  const notes = sortNotes(model.notes ?? []);
  const boxes = [
    ...freeClasses.map((classItem) => toSingleBox(classItem.id, toClassNodeSize(classItem))),
    ...frames,
    ...notes.map((note) => toSingleBox(note.id, toClassNoteSize(note))),
  ];
  return new Map(
    [...arrangeBoxes(model, boxes, edges)].map(([id, { x, y }]) => [
      id,
      { x: Math.round(x + rootMargin), y: Math.round(y + rootMargin) },
    ]),
  );
}

function toSingleBox(
  id: string,
  { height, width }: ReturnType<typeof toClassNodeSize>,
): ArrangedBox {
  return { height, id, positions: new Map([[id, { x: 0, y: 0 }]]), width };
}

function toFrameBox(
  model: ClassDiagramModel,
  id: string,
  members: readonly ClassDiagramClass[],
  edges: readonly CompactEdge[],
): ArrangedBox {
  const boxes = members.map((classItem) => toSingleBox(classItem.id, toClassNodeSize(classItem)));
  const inner = arrangeBoxes(model, boxes, edges);
  const leaves = boxes.map(({ height, id: leafId, width }) => {
    const { x, y } = inner.get(leafId) ?? { x: 0, y: 0 };
    return {
      height,
      id: leafId,
      width,
      x: x + classNamespacePadding,
      y: y + classNamespacePadding,
    };
  });
  return {
    height: Math.max(...leaves.map((leaf) => leaf.y + leaf.height)) + classNamespacePadding,
    id,
    leaves,
    positions: new Map(leaves.map(({ id: leafId, x, y }) => [leafId, { x, y }])),
    weight: leaves.length,
    width: Math.max(...leaves.map((leaf) => leaf.x + leaf.width)) + classNamespacePadding,
  };
}

/** 箱を並べ、中のクラスと付箋の左上の位置を返す。いちばん左上の箱の角が (0, 0) になる。 */
function arrangeBoxes(
  model: ClassDiagramModel,
  boxes: readonly ArrangedBox[],
  edges: readonly CompactEdge[],
): Positions {
  const owners = new Map(
    boxes.flatMap((box) => [...box.positions.keys()].map((id) => [id, box.id] as const)),
  );
  const boxEdges = edges.flatMap((edge) => {
    const source = owners.get(edge.source);
    const target = owners.get(edge.target);
    if (source === undefined || target === undefined) return [];
    // 枠の中だけの線は、枠を並べるときには使わない。
    if (source === target && edge.source !== edge.target) return [];
    return [{ ...edge, source, target }];
  });
  // 継承と実装があれば、親を上に置く決まりを守るため、上から下の向きのまま並べる。
  const reshapable = !model.relations.some(
    (relation) => relation.type === "extension" || relation.type === "implementation",
  );
  const centers = arrangeCompact(boxes, boxEdges, {
    direction: "TB",
    edgesep: 24,
    leafEdges: edges.filter((edge) => owners.has(edge.source) && owners.has(edge.target)),
    nodesep: 64,
    ranksep: 88,
    rotatable: reshapable,
    wrappable: reshapable,
  });
  return new Map(
    boxes.flatMap((box) => {
      const center = centers.get(box.id) ?? { x: 0, y: 0 };
      return [...box.positions].map(
        ([id, { x, y }]) =>
          [id, { x: center.x - box.width / 2 + x, y: center.y - box.height / 2 + y }] as const,
      );
    }),
  );
}

function toEdges(model: ClassDiagramModel): readonly CompactEdge[] {
  // 演算子の左（from）が、継承・実装・集約・合成では親や全体になる。上に置くため、from から to へ向ける。
  const relationEdges = model.relations.toSorted(byOrder).map((relation) => ({
    id: relation.id,
    // 線の名前と、両端の「1」「many」を、重ならずに縦に並べられる高さ。
    labelHeight:
      20 *
      Math.max(
        1,
        [relation.label, relation.fromCardinality, relation.toCardinality].filter(
          (text) => text !== undefined && text !== "",
        ).length,
      ),
    labelWidth: 48,
    source: relation.fromClassId,
    target: relation.toClassId,
  }));
  // 付箋は、付け先のクラスの隣に並ぶように、線でつながっているものとして並べる。
  const noteEdges = sortNotes(model.notes ?? []).flatMap(({ classId, id }) =>
    classId === undefined
      ? []
      : [
          {
            id: toClassNoteLinkId(id),
            labelHeight: 0,
            labelWidth: 0,
            source: classId,
            target: id,
          },
        ],
  );
  return [...relationEdges, ...noteEdges];
}
