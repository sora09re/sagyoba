import {
  applyPosition,
  reuseElement,
  toMatchedId,
  type DiagramFileFormat,
} from "./diagram-file-format";
import { toClassNodeSize, toClassPosition } from "./class-diagram-geometry";
import { toClassLines, toClassRelationLine, toNamespaceDeclaration } from "./class-diagram-mermaid";
import {
  sortNotes,
  toClassNoteLine,
  toClassNoteLinkId,
  toClassNotePosition,
  toClassNoteSize,
  toClassNoteTextIds,
} from "./class-diagram-notes";
import { toClassNamespaceTextIds, toClassTextIds } from "./class-diagram-text-ids";
import type { ClassDiagramModel, TextDiagram } from "./types";

const emptyModel: ClassDiagramModel = { classes: [], relations: [] };

export const classDiagramFileFormat: DiagramFileFormat<TextDiagram> = {
  rebuild: ({ boxes, current, imported, links }) => {
    const model = imported.classModel ?? emptyModel;
    return {
      ...imported,
      classModel: {
        classes: model.classes.map((classItem) =>
          reuseElement(classItem, current?.classModel?.classes, boxes, {
            namespaceId:
              classItem.namespaceId === undefined
                ? undefined
                : toMatchedId(classItem.namespaceId, boxes),
            order: classItem.order,
          }),
        ),
        namespaces: model.namespaces?.map((namespace) =>
          reuseElement(namespace, current?.classModel?.namespaces, boxes, {
            order: namespace.order,
          }),
        ),
        notes: model.notes?.map((note) =>
          reuseElement(note, current?.classModel?.notes, boxes, {
            classId: note.classId === undefined ? undefined : toMatchedId(note.classId, boxes),
            order: note.order,
          }),
        ),
        relations: model.relations.map((relation) =>
          reuseElement(relation, current?.classModel?.relations, links, {
            fromClassId: toMatchedId(relation.fromClassId, boxes),
            order: relation.order,
            toClassId: toMatchedId(relation.toClassId, boxes),
          }),
        ),
      },
    };
  },
  toBoxes: (diagram) => {
    const { classes, namespaces = [], notes = [] } = diagram.classModel ?? emptyModel;
    const textIds = toClassTextIds(classes);
    const noteTextIds = toClassNoteTextIds(notes, textIds);
    const namespaceTextIds = toClassNamespaceTextIds(namespaces, textIds);
    // 枠の位置は中のクラスで決まるので、位置の行には書かない。
    const namespaceBoxes = namespaces.map((namespace) => ({
      group: namespaceTextIds.get(namespace.id) ?? namespace.id,
      id: namespace.id,
      label: namespace.name,
      text: toNamespaceDeclaration(namespace, namespaceTextIds),
    }));
    const classBoxes = classes.map((classItem) => ({
      group: textIds.get(classItem.id) ?? classItem.id,
      id: classItem.id,
      label: classItem.name,
      parentId: classItem.namespaceId,
      position: toClassPosition(classItem),
      size: toClassNodeSize(classItem),
      text: [
        namespaceTextIds.get(classItem.namespaceId ?? "") ?? "",
        ...toClassLines(classItem, textIds),
      ].join("\n"),
    }));
    const noteBoxes = sortNotes(notes).map((note) => ({
      group: noteTextIds.get(note.id) ?? note.id,
      id: note.id,
      label: note.text,
      position: toClassNotePosition(note),
      size: toClassNoteSize(note),
      text: toClassNoteLine(note, textIds),
    }));
    return [...namespaceBoxes, ...classBoxes, ...noteBoxes];
  },
  toLinks: (diagram) => {
    const { classes, notes = [], relations } = diagram.classModel ?? emptyModel;
    const textIds = toClassTextIds(classes);
    const relationLinks = relations.map((relation) => ({
      group: `${textIds.get(relation.fromClassId)} ${textIds.get(relation.toClassId)}`,
      id: relation.id,
      label: relation.label ?? "",
      sourceId: relation.fromClassId,
      targetId: relation.toClassId,
      text: toClassRelationLine(relation, textIds),
    }));
    // 付箋と付け先のクラスをつなぐ線。新しい付箋を、付け先の近くに置くためにも使う。
    const noteLinks = notes.flatMap(({ classId, id }) =>
      classId === undefined
        ? []
        : [
            {
              group: `${id} ${classId}`,
              id: toClassNoteLinkId(id),
              label: "",
              sourceId: classId,
              targetId: id,
              text: "note",
            },
          ],
    );
    return [...relationLinks, ...noteLinks];
  },
  withPositions: (diagram, positions) => {
    const model = diagram.classModel ?? emptyModel;
    return {
      ...diagram,
      classModel: {
        ...model,
        classes: model.classes.map((classItem) => applyPosition(classItem, positions)),
        notes: model.notes?.map((note) => applyPosition(note, positions)),
      },
    };
  },
};
