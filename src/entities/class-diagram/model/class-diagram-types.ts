import type { BoxPosition } from "../../../shared/lib/box-geometry";

export type ClassDiagram = {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly type: "class";
  readonly classModel: ClassDiagramModel;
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
  readonly position?: BoxPosition;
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
  readonly position?: BoxPosition;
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
