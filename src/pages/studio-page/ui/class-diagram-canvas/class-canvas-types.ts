import type { Edge, Node } from "@xyflow/react";
import type {
  ClassDiagram,
  ClassDiagramClass,
  ClassDiagramNamespace,
  ClassDiagramNote,
  ClassDiagramRelation,
} from "../../../../entities/flowchart";
import type { ClassDiagramSelection } from "../../model/studio-tools/element-selection";
import type { CanvasKeyboardScope } from "../flowchart-canvas/use-canvas-keyboard-scope";
import type { ClassCanvasEditor, ClassDiagramCanvasActions } from "./class-diagram-actions";

export type { ClassCanvasEditor } from "./class-diagram-actions";

type ClassNodeData = Record<string, unknown> & {
  readonly actions: ClassDiagramCanvasActions;
  readonly classItem: ClassDiagramClass;
  readonly editable: boolean;
  readonly isEditing: boolean;
};

export type ClassBoxNode = Node<ClassNodeData, "class-node">;

export type ClassCanvasEditing = {
  readonly id: string | undefined;
  readonly onChange: (id?: string) => void;
};

type ClassNoteData = Record<string, unknown> & {
  readonly actions: ClassDiagramCanvasActions;
  readonly editable: boolean;
  readonly isEditing: boolean;
  readonly note: ClassDiagramNote;
  readonly onChangeEditing: ClassCanvasEditing["onChange"];
  readonly onRemove: (noteId: string) => void;
};

export type ClassNoteNode = Node<ClassNoteData, "class-note">;

type ClassNamespaceData = Record<string, unknown> & {
  readonly actions: ClassDiagramCanvasActions;
  readonly editable: boolean;
  readonly isDropTarget: boolean;
  readonly isEditing: boolean;
  readonly isSelected: boolean;
  readonly namespace: ClassDiagramNamespace;
  readonly onChangeEditing: ClassCanvasEditing["onChange"];
};

export type ClassNamespaceNode = Node<ClassNamespaceData, "class-namespace">;

export type ClassItemNode = ClassBoxNode | ClassNoteNode;

export type ClassCanvasNode = ClassItemNode | ClassNamespaceNode;

export type ClassRelationEditing = {
  readonly onChangeLabel: (relationId: string, label: string) => void;
  readonly onRemove: (relationId: string) => void;
};

type ClassRelationData = Record<string, unknown> & {
  readonly editing: ClassRelationEditing | undefined;
  readonly relation: ClassDiagramRelation;
  readonly parallelOffset: number;
  readonly onSelect: (relationId: string) => void;
};

export type ClassRelationEdge = Edge<ClassRelationData, "class-relation">;

type ClassNoteLinkData = Record<string, unknown> & { readonly noteId: string };

export type ClassNoteLinkEdge = Edge<ClassNoteLinkData, "class-note-link">;

export type ClassCanvasEdge = ClassNoteLinkEdge | ClassRelationEdge;

export type ClassCanvasSelection = ClassDiagramSelection | undefined;

export type ClassDiagramCanvasProps = {
  readonly diagram: ClassDiagram;
  readonly editable?: boolean;
  readonly keyboardScope?: CanvasKeyboardScope;
  readonly onClearSelection: () => void;
  readonly onEdit: ClassCanvasEditor;
  readonly onSelect: (selection: ClassDiagramSelection) => void;
  readonly selection: ClassCanvasSelection;
};
