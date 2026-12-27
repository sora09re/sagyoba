import type { BoxPosition } from "../../../shared/lib/box-geometry";

export type ErDiagram = {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly type: "er";
  readonly erModel: ErDiagramModel;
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
  readonly position?: BoxPosition;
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
