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
  /** 付箋。付箋に対応する前に保存した図にはない。 */
  readonly notes?: readonly ClassDiagramNote[];
  /** クラスを囲む枠。枠に対応する前に保存した図にはない。 */
  readonly namespaces?: readonly ClassDiagramNamespace[];
};

/** クラスを囲む枠（Mermaid の namespace）。集約の範囲などを表す。大きさは、中のクラスの位置で決まる。 */
export type ClassDiagramNamespace = {
  readonly id: string;
  readonly name: string;
  readonly order: number;
};

export type ClassDiagramNote = {
  /** 付け先のクラス。どこにも付けないなら undefined。 */
  readonly classId?: string;
  readonly id: string;
  readonly order: number;
  readonly position?: BoxPosition;
  readonly text: string;
};

export type ClassDiagramClass = {
  readonly id: string;
  readonly name: string;
  /** 入っている枠。入っていなければ undefined。 */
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
