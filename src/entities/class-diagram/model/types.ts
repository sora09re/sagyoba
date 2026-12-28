import type { TextDiagramPosition } from "../../../shared/lib/geometry";

export type ClassDiagram = {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly type: "class";
  readonly classModel: ClassDiagramModel;
};

export type ClassDiagramEdit = (diagram: ClassDiagram) => ClassDiagram;

export type ClassDiagramSelection = {
  readonly id: string;
  readonly type: "class" | "namespace" | "note" | "relation";
};

export type ClassDiagramModel = {
  readonly classes: readonly ClassDiagramClass[];
  readonly relations: readonly ClassDiagramRelation[];
  readonly notes?: readonly ClassDiagramNote[];
  readonly namespaces?: readonly ClassDiagramNamespace[];
};

export type ClassDiagramNamespace = {
  readonly id: string;
  readonly name: string;
  readonly order: number;
};

export type ClassDiagramNote = {
  readonly classId?: string;
  readonly id: string;
  readonly order: number;
  readonly position?: TextDiagramPosition;
  readonly text: string;
};

export type ClassDiagramClass = {
  readonly id: string;
  readonly name: string;
  readonly namespaceId?: string;
  readonly stereotype?: "abstract" | "class" | "enumeration" | "interface";
  readonly attributes: readonly ClassDiagramMember[];
  readonly methods: readonly ClassDiagramMember[];
  readonly order: number;
  readonly position?: TextDiagramPosition;
};

export type ClassDiagramMember = {
  readonly id: string;
  readonly isAbstract?: boolean;
  readonly isStatic?: boolean;
  readonly name: string;
  readonly type?: string;
  readonly visibility: "package" | "private" | "protected" | "public";
  readonly order: number;
};

export type ClassDiagramRelationType =
  | "aggregation"
  | "association"
  | "composition"
  | "dependency"
  | "extension"
  | "implementation";

export type ClassDiagramRelation = {
  readonly id: string;
  readonly fromClassId: string;
  readonly toClassId: string;
  readonly type: ClassDiagramRelationType;
  readonly label?: string;
  readonly fromCardinality?: string;
  readonly toCardinality?: string;
  readonly order: number;
};
