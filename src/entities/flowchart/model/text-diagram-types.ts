type TextDiagramBase = {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type ClassDiagram = TextDiagramBase & {
  readonly type: "class";
  readonly classModel: ClassDiagramModel;
};

export type ErDiagram = TextDiagramBase & {
  readonly type: "er";
  readonly erModel: ErDiagramModel;
};

export type StateDiagram = TextDiagramBase & {
  readonly type: "state";
  readonly stateModel: StateDiagramModel;
};

export type MindmapDiagram = TextDiagramBase & {
  readonly type: "mindmap";
  readonly mindmapModel: MindmapModel;
};

export type TextDiagram = ClassDiagram | ErDiagram | MindmapDiagram | StateDiagram;

export type TextDiagramType = TextDiagram["type"];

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
  readonly position?: TextDiagramPosition;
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

export type StateDiagramModel = {
  readonly states: readonly StateDiagramState[];
  readonly transitions: readonly StateDiagramTransition[];
};

export type StateDiagramStateKind =
  | "choice"
  | "composite"
  | "end"
  | "fork"
  | "join"
  | "state"
  | "start";

/** 複合状態の中の向き。未指定なら Mermaid の既定（親に合わせる）になる。 */
export type StateDiagramDirection = "BT" | "LR" | "RL" | "TB";

export type StateDiagramState = {
  readonly id: string;
  readonly label: string;
  readonly kind: StateDiagramStateKind;
  /** 複合状態の中の向き。複合状態のときだけ使う。 */
  readonly direction?: StateDiagramDirection;
  readonly parentStateId?: string;
  readonly order: number;
  readonly position?: TextDiagramPosition;
};

export type StateDiagramTransition = {
  readonly id: string;
  readonly fromStateId: string;
  readonly toStateId: string;
  readonly label?: string;
  readonly guard?: string;
  readonly action?: string;
  readonly order: number;
};

export type ErDiagramModel = {
  readonly entities: readonly ErDiagramEntity[];
  readonly relationships: readonly ErDiagramRelationship[];
};

export type ErDiagramEntity = {
  readonly alias?: string;
  readonly id: string;
  readonly name: string;
  readonly attributes: readonly ErDiagramAttribute[];
  readonly order: number;
  readonly position?: TextDiagramPosition;
};

export type ErDiagramAttribute = {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly key?: "FK" | "PK" | "UK" | "PK, FK" | "PK, UK" | "FK, UK" | "PK, FK, UK";
  readonly comment?: string;
  readonly nullable?: boolean;
  readonly order: number;
};

export type ErDiagramCardinality = "one" | "one-or-more" | "zero-or-more" | "zero-or-one";

export type ErDiagramRelationship = {
  readonly id: string;
  readonly fromEntityId: string;
  readonly toEntityId: string;
  readonly fromCardinality: ErDiagramCardinality;
  readonly toCardinality: ErDiagramCardinality;
  readonly label: string;
  readonly identifying?: boolean;
  readonly order: number;
};

export type MindmapModel = {
  readonly root?: MindmapTopic;
};

export type MindmapTopicShape =
  | "bang"
  | "circle"
  | "cloud"
  | "default"
  | "hexagon"
  | "rounded"
  | "square";

export type MindmapTopic = {
  readonly id: string;
  readonly label: string;
  readonly shape: MindmapTopicShape;
  readonly children: readonly MindmapTopic[];
  /** ファイルに書いた ID（`textId["label"]`）。label と同じときと、形が default のときはない。 */
  readonly textId?: string;
  /** ファイルに書いた `::icon(...)`。画面には描かない。 */
  readonly icon?: string;
  /** ファイルに書いた `:::a b`。画面には描かない。 */
  readonly className?: string;
};

export type TextDiagramPosition = {
  readonly x: number;
  readonly y: number;
};
