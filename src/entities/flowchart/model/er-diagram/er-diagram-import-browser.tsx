import { describe, expect, it } from "vite-plus/test";
import { importDiagramMermaid } from "../studio-file/diagram-import";
import { generateDiagramMermaid } from "../studio-file/diagram-mermaid";
import { isDiagram } from "../flowchart/flowchart-diagram-validation";

async function importEr(source: string) {
  const diagram = await importDiagramMermaid(source);
  if (diagram.type !== "er") throw new Error("Expected ER diagram");
  return diagram;
}

describe("Mermaid ER import", () => {
  it("imports editable attributes, keys, comments and relationships", async () => {
    const diagram = await importEr(`erDiagram
      CUSTOMER ||--o{ ORDER : places
      CUSTOMER {
        int id PK
        string email UK "連絡先"
      }
      ORDER {
        int customer_id PK, FK
        string memo "nullable"
      }`);
    expect(isDiagram(diagram)).toBe(true);
    expect(diagram.title).toBe("インポートしたER図");
    expect(diagram.erModel.entities.map((entity) => entity.name)).toEqual(["CUSTOMER", "ORDER"]);
    expect(diagram.erModel.entities[0].attributes).toMatchObject([
      { name: "id", type: "int", key: "PK", order: 1 },
      { name: "email", type: "string", key: "UK", comment: "連絡先", order: 2 },
    ]);
    expect(diagram.erModel.entities[1].attributes).toMatchObject([
      { name: "customer_id", key: "PK, FK" },
      { name: "memo", nullable: true },
    ]);
    expect(diagram.erModel.relationships[0]).toMatchObject({
      fromEntityId: diagram.erModel.entities[0].id,
      toEntityId: diagram.erModel.entities[1].id,
      fromCardinality: "one",
      toCardinality: "zero-or-more",
      identifying: true,
      label: "places",
    });
    const roundTrip = await importEr(generateDiagramMermaid(diagram));
    expect(roundTrip.erModel).toEqual(diagram.erModel);
  });

  it("round trips all cardinalities on both endpoints, self relationships and empty labels", async () => {
    const source = `erDiagram
      A }o..o| B : ""
      B }|--|{ C : "many"
      C |o..|| A : optional
      A ||--o{ A : parent`;
    const diagram = await importEr(source);
    expect(
      diagram.erModel.relationships.map((item) => [item.fromCardinality, item.toCardinality]),
    ).toEqual([
      ["zero-or-more", "zero-or-one"],
      ["one-or-more", "one-or-more"],
      ["zero-or-one", "one"],
      ["one", "zero-or-more"],
    ]);
    expect((await importEr(generateDiagramMermaid(diagram))).erModel).toEqual(diagram.erModel);
  });

  it("accepts fences, titles, aliases, Unicode names and isolated entities", async () => {
    const diagram = await importEr(
      '```mermaid\n---\ntitle: 顧客管理\n---\nerDiagram\n%% comment\n"顧客 一覧" [顧客]\nEMPTY\n```',
    );
    expect(diagram.title).toBe("顧客管理");
    expect(diagram.erModel.entities[0]).toMatchObject({ name: "顧客 一覧", alias: "顧客" });
    expect((await importEr(generateDiagramMermaid(diagram))).erModel).toEqual(diagram.erModel);
  });

  it("rejects empty, malformed and unsupported input without creating a diagram", async () => {
    await expect(importDiagramMermaid(" ")).rejects.toThrow("入力");
    await expect(importDiagramMermaid("erDiagram")).rejects.toThrow("エンティティ");
    await expect(importDiagramMermaid("erDiagram\nA { int")).rejects.toThrow("Parse error");
    await expect(importDiagramMermaid('pie\n"a": 1')).rejects.toThrow("erDiagram");
  });

  it("keeps flowchart imports available through the shared entry point", async () => {
    expect((await importDiagramMermaid("flowchart LR\nA --> B")).type).toBe("flowchart");
  });
});
