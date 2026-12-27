import { removeEmptyNamespaces } from "./class-diagram-namespaces";
import { applyPosition } from "../../../shared/lib/diagram-file-format";
import { createAvailableId } from "../../../shared/lib/available-id";
import { getNextOrder } from "../../../shared/lib/ordered-items";
import type {
  ClassDiagram,
  ClassDiagramClass,
  ClassDiagramMember,
  ClassDiagramModel,
  ClassDiagramRelation,
  ClassDiagramRelationType,
} from "./class-diagram-types";
import type { BoxPosition } from "../../../shared/lib/box-geometry";

type ClassDiagramClassItem = ClassDiagramModel["classes"][number];

/** クラスを足す。位置を渡さなければ、並び順から決めた位置に置く。 */
export function addClassDiagramClass(
  diagram: ClassDiagram,
  input: { readonly position?: BoxPosition } = {},
): ClassDiagram {
  const model = diagram.classModel;
  const order = getNextOrder(model.classes);

  return {
    ...diagram,
    classModel: {
      ...model,
      classes: [
        ...model.classes,
        {
          attributes: [],
          id: createAvailableId(
            "class",
            [...model.classes, ...(model.notes ?? []), ...(model.namespaces ?? [])].map(
              (item) => item.id,
            ),
          ),
          methods: [],
          name: `Class${order}`,
          order,
          position: input.position ?? toDefaultClassPosition(order),
          stereotype: "class",
        },
      ],
    },
  };
}

export function updateClassDiagramClass(
  diagram: ClassDiagram,
  input: { readonly classId: string } & Partial<
    Pick<ClassDiagramClass, "name" | "position" | "stereotype">
  >,
): ClassDiagram {
  const { classId, ...updates } = input;

  return updateClassModel(diagram, (model) => ({
    ...model,
    classes: model.classes.map((classItem) =>
      classItem.id === classId ? { ...classItem, ...updates } : classItem,
    ),
  }));
}

export function addClassDiagramMember(
  diagram: ClassDiagram,
  input: { readonly classId: string; readonly memberType: "attribute" | "method" },
): ClassDiagram {
  return updateClassModel(diagram, (model) => ({
    ...model,
    classes: model.classes.map((classItem) =>
      classItem.id === input.classId ? addMemberToClass(classItem, input.memberType) : classItem,
    ),
  }));
}

export function updateClassDiagramMember(
  diagram: ClassDiagram,
  input: { readonly classId: string; readonly memberId: string } & Partial<
    Pick<ClassDiagramMember, "isAbstract" | "isStatic" | "name" | "type" | "visibility">
  >,
): ClassDiagram {
  return updateClassModel(diagram, (model) => ({
    ...model,
    classes: model.classes.map((classItem) =>
      classItem.id === input.classId ? updateMemberInClass(classItem, input) : classItem,
    ),
  }));
}

export function updateClassDiagramRelation(
  diagram: ClassDiagram,
  input: { readonly relationId: string } & Partial<
    Pick<
      ClassDiagramRelation,
      "fromCardinality" | "fromClassId" | "label" | "toCardinality" | "toClassId" | "type"
    >
  >,
): ClassDiagram {
  const { relationId, ...updates } = input;

  return updateClassModel(diagram, (model) => ({
    ...model,
    relations: model.relations.map((relation) =>
      relation.id === relationId ? { ...relation, ...updates } : relation,
    ),
  }));
}

export function addClassDiagramRelation(
  diagram: ClassDiagram,
  input: {
    readonly fromClassId?: string;
    readonly toClassId?: string;
    readonly type: ClassDiagramRelationType;
  },
): ClassDiagram {
  const model = diagram.classModel;
  const from =
    model.classes.find((classItem) => classItem.id === input.fromClassId) ?? model.classes[0];
  const to =
    model.classes.find((classItem) => classItem.id === input.toClassId) ??
    model.classes.find((classItem) => classItem.id !== from?.id) ??
    model.classes[0];

  if (from === undefined || to === undefined) {
    return diagram;
  }

  return {
    ...diagram,
    classModel: {
      ...model,
      relations: [
        ...model.relations,
        {
          fromClassId: from.id,
          id: createAvailableId(
            "relation",
            model.relations.map((relation) => relation.id),
          ),
          label: "",
          order: getNextOrder(model.relations),
          toClassId: to.id,
          type: input.type,
        },
      ],
    },
  };
}

/**
 * クラス、関係、付箋をまとめて削除する（元に戻す1回分）。消したクラスにつながる関係も消す。
 * 消したクラスに付いていた付箋は、書いた文がなくならないように、どこにも付けない付箋として残す。
 */
export function removeClassDiagramElements(
  diagram: ClassDiagram,
  input: {
    readonly classIds: readonly string[];
    readonly noteIds?: readonly string[];
    readonly relationIds: readonly string[];
  },
): ClassDiagram {
  const classIds = new Set(input.classIds);
  const noteIds = new Set(input.noteIds);
  const relationIds = new Set(input.relationIds);
  return updateClassModel(diagram, (model) =>
    removeEmptyNamespaces({
      ...model,
      classes: model.classes.filter((classItem) => !classIds.has(classItem.id)),
      notes: model.notes?.flatMap((note) => {
        if (noteIds.has(note.id)) return [];
        const isDetached = note.classId !== undefined && classIds.has(note.classId);
        return [isDetached ? { ...note, classId: undefined } : note];
      }),
      relations: model.relations.filter(
        (relation) =>
          !relationIds.has(relation.id) &&
          !classIds.has(relation.fromClassId) &&
          !classIds.has(relation.toClassId),
      ),
    }),
  );
}

/** ドラッグで動かしたクラスと付箋の位置を入れる。位置が変わらなければ同じ図を返す。 */
export function moveClassDiagramElements(
  diagram: ClassDiagram,
  positions: ReadonlyMap<string, BoxPosition>,
): ClassDiagram {
  const model = diagram.classModel;
  const isMoved = [...model.classes, ...(model.notes ?? [])].some((item) => {
    const position = positions.get(item.id);
    return (
      position !== undefined && (item.position?.x !== position.x || item.position.y !== position.y)
    );
  });
  if (!isMoved) return diagram;
  return {
    ...diagram,
    classModel: {
      ...model,
      classes: model.classes.map((classItem) => applyPosition(classItem, positions)),
      notes: model.notes?.map((note) => applyPosition(note, positions)),
    },
  };
}

export function removeClassDiagramMember(
  diagram: ClassDiagram,
  input: { readonly classId: string; readonly memberId: string },
) {
  return updateClassModel(diagram, (model) => ({
    ...model,
    classes: model.classes.map((classItem) =>
      classItem.id === input.classId
        ? {
            ...classItem,
            attributes: classItem.attributes.filter((member) => member.id !== input.memberId),
            methods: classItem.methods.filter((member) => member.id !== input.memberId),
          }
        : classItem,
    ),
  }));
}

function addMemberToClass(classItem: ClassDiagramClassItem, memberType: "attribute" | "method") {
  const collection = memberType === "attribute" ? classItem.attributes : classItem.methods;
  const member = createClassMember(collection, memberType);

  return memberType === "attribute"
    ? { ...classItem, attributes: [...classItem.attributes, member] }
    : { ...classItem, methods: [...classItem.methods, member] };
}

function updateMemberInClass(
  classItem: ClassDiagramClassItem,
  input: { readonly memberId: string } & Partial<
    Pick<ClassDiagramMember, "name" | "type" | "visibility">
  >,
) {
  return {
    ...classItem,
    attributes: updateMemberCollection(classItem.attributes, input),
    methods: updateMemberCollection(classItem.methods, input),
  };
}

function updateMemberCollection(
  members: readonly ClassDiagramMember[],
  input: { readonly memberId: string } & Partial<
    Pick<ClassDiagramMember, "isAbstract" | "isStatic" | "name" | "type" | "visibility">
  >,
) {
  const { memberId, ...updates } = input;

  return members.map((member) => (member.id === memberId ? { ...member, ...updates } : member));
}

function createClassMember(
  members: readonly ClassDiagramMember[],
  memberType: "attribute" | "method",
): ClassDiagramMember {
  const order = getNextOrder(members);

  return {
    id: createAvailableId(
      memberType,
      members.map((member) => member.id),
    ),
    name: memberType === "attribute" ? `field${order}` : `method${order}()`,
    order,
    visibility: "public",
  };
}

function updateClassModel(
  diagram: ClassDiagram,
  update: (model: ClassDiagramModel) => ClassDiagramModel,
) {
  return { ...diagram, classModel: update(diagram.classModel) };
}

function toDefaultClassPosition(order: number) {
  return {
    x: 32 + ((order - 1) % 2) * 288,
    y: 64 + Math.floor((order - 1) / 2) * 220,
  };
}
