import { createAvailableId } from "./diagram-element-id";
import { getNextOrder } from "./ordered-items";
import type { ClassDiagramNamespace } from "./text-diagram-types";
import type { ClassDiagramModel, TextDiagram } from "./types";

type Rect = {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

/** 枠と、中のクラスのあいだの余白。 */
export const classNamespacePadding = 32;

/** 中のクラスを囲む枠の位置と大きさ。 */
export function toClassNamespaceBounds(members: readonly Rect[]): Rect {
  const x = Math.min(...members.map((member) => member.x)) - classNamespacePadding;
  const y = Math.min(...members.map((member) => member.y)) - classNamespacePadding;
  const right = Math.max(...members.map((member) => member.x + member.width));
  const bottom = Math.max(...members.map((member) => member.y + member.height));
  return {
    height: bottom + classNamespacePadding - y,
    width: right + classNamespacePadding - x,
    x,
    y,
  };
}

/** 選んだクラスを、新しい枠で囲む。ほかの枠に入っていたクラスは、新しい枠に移す。 */
export function addClassDiagramNamespace(
  diagram: TextDiagram,
  input: { readonly classIds: readonly string[]; readonly name: string },
): TextDiagram {
  const model = diagram.classModel;
  const classIds = new Set(input.classIds);
  if (model === undefined || !model.classes.some(({ id }) => classIds.has(id))) return diagram;
  const namespaces = model.namespaces ?? [];
  const usedIds = [...namespaces, ...model.classes, ...(model.notes ?? [])].map(({ id }) => id);
  const namespace: ClassDiagramNamespace = {
    id: createAvailableId("namespace", usedIds),
    name: input.name,
    order: getNextOrder(namespaces),
  };
  return moveClassesToNamespace(
    { ...diagram, classModel: { ...model, namespaces: [...namespaces, namespace] } },
    { classIds: input.classIds, namespaceId: namespace.id },
  );
}

export function renameClassDiagramNamespace(
  diagram: TextDiagram,
  input: { readonly name: string; readonly namespaceId: string },
): TextDiagram {
  const model = diagram.classModel;
  if (model?.namespaces === undefined) return diagram;
  const namespaces = model.namespaces.map((namespace) =>
    namespace.id === input.namespaceId
      ? Object.assign({}, namespace, { name: input.name })
      : namespace,
  );
  return { ...diagram, classModel: { ...model, namespaces } };
}

/** クラスを枠に入れる。namespaceId が undefined なら、枠から外す。変わらなければ同じ図を返す。 */
export function moveClassesToNamespace(
  diagram: TextDiagram,
  input: { readonly classIds: readonly string[]; readonly namespaceId: string | undefined },
): TextDiagram {
  const model = diagram.classModel;
  if (model === undefined) return diagram;
  const classIds = new Set(input.classIds);
  const isMoved = model.classes.some(
    ({ id, namespaceId }) => classIds.has(id) && namespaceId !== input.namespaceId,
  );
  if (!isMoved) return diagram;
  const classes = model.classes.map((classItem) =>
    classIds.has(classItem.id)
      ? Object.assign({}, classItem, { namespaceId: input.namespaceId })
      : classItem,
  );
  return { ...diagram, classModel: removeEmptyNamespaces({ ...model, classes }) };
}

/** 枠だけを消す。中のクラスは残す。 */
export function removeClassDiagramNamespace(
  diagram: TextDiagram,
  namespaceId: string,
): TextDiagram {
  const members = (diagram.classModel?.classes ?? []).filter(
    (classItem) => classItem.namespaceId === namespaceId,
  );
  return moveClassesToNamespace(diagram, {
    classIds: members.map(({ id }) => id),
    namespaceId: undefined,
  });
}

/** Mermaid は中身のない枠を読めず、図の全体が開けなくなるので、クラスがなくなった枠は消す。 */
export function removeEmptyNamespaces(model: ClassDiagramModel): ClassDiagramModel {
  if (model.namespaces === undefined) return model;
  const usedIds = new Set(model.classes.map(({ namespaceId }) => namespaceId));
  return { ...model, namespaces: model.namespaces.filter(({ id }) => usedIds.has(id)) };
}
