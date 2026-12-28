import { describe, expect, it } from "vite-plus/test";
import { generateDiagramMermaid } from "./diagram-mermaid";
import { classDiagramTemplate, type ClassDiagram } from "@/entities/class-diagram/@x/studio-file";
import { erDiagramTemplate, type ErDiagram } from "@/entities/er-diagram/@x/studio-file";
import { stateDiagramTemplate, type StateDiagram } from "@/entities/state-diagram/@x/studio-file";

describe("text diagrams", () => {
  it("generates class diagrams from structured model", () => {
    expect(generateDiagramMermaid(classDiagramTemplate)).toContain(
      [
        "classDiagram",
        "  class User {",
        "    + id: string",
        "    + name: string",
        "  }",
        "  class Order {",
        "    + id: string",
        "    + submit()",
        "  }",
        '  User "1" --> "many" Order : places',
      ].join("\n"),
    );
  });

  it("generates Mermaid class relation operators in model direction", () => {
    const diagram: ClassDiagram = {
      ...classDiagramTemplate,
      classModel: {
        ...classDiagramTemplate.classModel,
        relations: [
          createClassRelation("dependency", 1),
          createClassRelation("extension", 2),
          createClassRelation("implementation", 3),
        ],
      },
    };

    expect(generateDiagramMermaid(diagram)).toContain(
      ["  User ..> Order", "  User <|-- Order", "  User <|.. Order"].join("\n"),
    );
  });

  it("generates state diagrams from structured model", () => {
    expect(generateDiagramMermaid(stateDiagramWithChoice)).toContain(
      [
        "stateDiagram-v2",
        "  state choice <<choice>>",
        "  state join <<join>>",
        "  [*] --> choice : validate [ok]",
      ].join("\n"),
    );
  });

  it("generates ER diagrams from structured model", () => {
    expect(generateDiagramMermaid(erDiagramWithNullableAttribute)).toContain(
      ["erDiagram", "  USER {", '    string id PK "nullable"', "  }"].join("\n"),
    );
  });
});

const classDiagramWithTitle: ClassDiagram = {
  ...classDiagramTemplate,
  title: 'コード図: "A" - API',
  classModel: {
    classes: [
      {
        id: "class_repository",
        name: "DiagramRepository",
        stereotype: "interface",
        attributes: [],
        methods: [
          {
            id: "save",
            name: "save(diagram: Diagram)",
            order: 1,
            type: "Promise~Diagram~",
            visibility: "public",
          },
          { id: "create", isStatic: true, name: "create", order: 2, visibility: "private" },
        ],
        order: 1,
      },
    ],
    relations: [],
  },
};

describe("class diagram Mermaid", () => {
  it("writes the title and method return types in Mermaid's class syntax", () => {
    expect(generateDiagramMermaid(classDiagramWithTitle)).toBe(
      [
        "---",
        'title: "コード図: \\"A\\" - API"',
        "---",
        "classDiagram",
        "  class DiagramRepository {",
        "    + save(diagram: Diagram) Promise~Diagram~",
        "    - create()$",
        "  }",
        "  <<interface>> DiagramRepository",
      ].join("\n"),
    );
  });
});

function createClassRelation(type: "dependency" | "extension" | "implementation", order: number) {
  return {
    fromClassId: "class_user",
    id: `relation_${order}`,
    order,
    toClassId: "class_order",
    type,
  } as const;
}

const stateDiagramWithChoice: StateDiagram = {
  ...stateDiagramTemplate,
  stateModel: {
    states: [
      { id: "start", kind: "start", label: "開始", order: 1 },
      { id: "choice", kind: "choice", label: "分岐", order: 2 },
      { id: "join", kind: "join", label: "結合", order: 3 },
      { id: "end", kind: "end", label: "終了", order: 4 },
    ],
    transitions: [
      {
        fromStateId: "start",
        guard: "ok",
        id: "transition_1",
        label: "validate",
        order: 1,
        toStateId: "choice",
      },
    ],
  },
};

const erDiagramWithNullableAttribute: ErDiagram = {
  ...erDiagramTemplate,
  erModel: {
    entities: [
      {
        attributes: [
          {
            id: "attribute_1",
            key: "PK",
            name: "id",
            nullable: true,
            order: 1,
            type: "string",
          },
        ],
        id: "entity_1",
        name: "USER",
        order: 1,
      },
    ],
    relationships: [],
  },
};
