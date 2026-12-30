import {
  addClassDiagramMember,
  moveClassesToNamespace,
  removeClassDiagramNamespace,
  renameClassDiagramNamespace,
  removeClassDiagramElements,
  removeClassDiagramMember,
  updateClassDiagramClass,
  updateClassDiagramMember,
  updateClassDiagramNote,
  updateClassDiagramRelation,
  type ClassDiagram,
  type ClassDiagramClass,
  type ClassDiagramMember,
  type ClassDiagramNote,
  type ClassDiagramRelation,
} from "../../../../entities/flowchart";
import type { ClassDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";

/** 図を1回編集する（元に戻す1回分）。編集後の図を返す。 */
export type ClassCanvasEditor = (edit: ClassDiagramEdit) => Promise<ClassDiagram | undefined>;

/** クラスとメンバーと関係の中身を変える操作。キャンバスの中の入力欄とインスペクターで使う。 */
export type ClassDiagramCanvasActions = {
  readonly onAddMember: (classId: string, memberType: "attribute" | "method") => void;
  readonly onChangeClass: (
    classId: string,
    input: Partial<Pick<ClassDiagramClass, "name" | "stereotype">>,
  ) => void;
  readonly onChangeMember: (
    classId: string,
    memberId: string,
    input: Partial<
      Pick<ClassDiagramMember, "isAbstract" | "isStatic" | "name" | "type" | "visibility">
    >,
  ) => void;
  readonly onChangeNote: (
    noteId: string,
    input: Partial<Pick<ClassDiagramNote, "classId" | "text">>,
  ) => void;
  readonly onChangeRelation: (
    relationId: string,
    input: Partial<
      Pick<
        ClassDiagramRelation,
        "fromCardinality" | "fromClassId" | "label" | "toCardinality" | "toClassId" | "type"
      >
    >,
  ) => void;
  /** namespaceId が undefined なら、枠から外す。 */
  readonly onMoveToNamespace: (classId: string, namespaceId: string | undefined) => void;
  readonly onRemoveClass: (classId: string) => void;
  readonly onRemoveMember: (classId: string, memberId: string) => void;
  /** 枠だけを消す。中のクラスは残す。 */
  readonly onRemoveNamespace: (namespaceId: string) => void;
  readonly onRemoveNote: (noteId: string) => void;
  readonly onRemoveRelation: (relationId: string) => void;
  readonly onRenameNamespace: (namespaceId: string, name: string) => void;
};

/** どの操作も図への1回の編集（元に戻す1回分）にする。 */
export function toClassDiagramActions(onEdit: ClassCanvasEditor): ClassDiagramCanvasActions {
  const edit = (update: Parameters<ClassCanvasEditor>[0]) => {
    void onEdit(update);
  };
  return {
    onAddMember: (classId, memberType) => {
      edit((current) => addClassDiagramMember(current, { classId, memberType }));
    },
    onChangeClass: (classId, input) => {
      edit((current) => updateClassDiagramClass(current, { classId, ...input }));
    },
    onChangeMember: (classId, memberId, input) => {
      edit((current) => updateClassDiagramMember(current, { classId, memberId, ...input }));
    },
    onChangeNote: (noteId, input) => {
      edit((current) => updateClassDiagramNote(current, { noteId, ...input }));
    },
    onChangeRelation: (relationId, input) => {
      edit((current) => updateClassDiagramRelation(current, { relationId, ...input }));
    },
    onMoveToNamespace: (classId, namespaceId) => {
      edit((current) => moveClassesToNamespace(current, { classIds: [classId], namespaceId }));
    },
    onRemoveClass: (classId) => {
      edit((current) =>
        removeClassDiagramElements(current, { classIds: [classId], relationIds: [] }),
      );
    },
    onRemoveMember: (classId, memberId) => {
      edit((current) => removeClassDiagramMember(current, { classId, memberId }));
    },
    onRemoveNamespace: (namespaceId) => {
      edit((current) => removeClassDiagramNamespace(current, namespaceId));
    },
    onRemoveNote: (noteId) => {
      edit((current) =>
        removeClassDiagramElements(current, { classIds: [], noteIds: [noteId], relationIds: [] }),
      );
    },
    onRenameNamespace: (namespaceId, name) => {
      edit((current) => renameClassDiagramNamespace(current, { name, namespaceId }));
    },
    onRemoveRelation: (relationId) => {
      edit((current) =>
        removeClassDiagramElements(current, { classIds: [], relationIds: [relationId] }),
      );
    },
  };
}
