import { afterEach, describe, expect, it } from "vite-plus/test";
import { indexedDB } from "fake-indexeddb";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import { createIndexedDbFileRepository } from "./indexed-db-file-repository";
import { sequenceDiagramTemplate } from "./sequence-template";

describe("createIndexedDbDiagramRepository", () => {
  afterEach(() => {
    indexedDB.deleteDatabase("test-sagyoba");
  });

  it("creates a diagram from a template and reads it back", async () => {
    const repository = createIndexedDbFileRepository({
      databaseName: "test-sagyoba",
      indexedDb: indexedDB,
      createId: () => "diagram-1",
      now: () => "2026-07-05T00:00:00.000Z",
    });

    const diagram = await repository.createFromTemplate({
      template: sampleFlowchart,
      title: "注文システム業務フロー",
    });

    await expect(repository.get(diagram.id)).resolves.toEqual({
      ...sampleFlowchart,
      id: "diagram-1",
      title: "注文システム業務フロー",
      createdAt: "2026-07-05T00:00:00.000Z",
      updatedAt: "2026-07-05T00:00:00.000Z",
    });
  });

  it("lists diagrams by latest update first", async () => {
    let nextId = 0;
    const dates = ["2026-07-05T00:00:00.000Z", "2026-07-06T00:00:00.000Z"] as const;
    const repository = createIndexedDbFileRepository({
      databaseName: "test-sagyoba",
      indexedDb: indexedDB,
      createId: () => `diagram-${(nextId += 1)}`,
      now: () => dates[nextId - 1],
    });

    await repository.createFromTemplate({ template: sampleFlowchart, title: "First" });
    await repository.createFromTemplate({ template: sampleFlowchart, title: "Second" });

    await expect(repository.list()).resolves.toEqual([
      {
        id: "diagram-2",
        mode: "standard",
        title: "Second",
        type: "flowchart",
        updatedAt: "2026-07-06T00:00:00.000Z",
      },
      {
        id: "diagram-1",
        mode: "standard",
        title: "First",
        type: "flowchart",
        updatedAt: "2026-07-05T00:00:00.000Z",
      },
    ]);
  });

  it("updates updatedAt when saving a diagram", async () => {
    let saveTime = "2026-07-05T00:00:00.000Z";
    const repository = createIndexedDbFileRepository({
      databaseName: "test-sagyoba",
      indexedDb: indexedDB,
      createId: () => "diagram-1",
      now: () => saveTime,
    });

    const diagram = await repository.createFromTemplate({
      template: sampleFlowchart,
      title: "Before",
    });
    saveTime = "2026-07-06T00:00:00.000Z";

    const savedDiagram = await repository.save({ ...diagram, title: "After" });

    expect(savedDiagram.updatedAt).toBe("2026-07-06T00:00:00.000Z");
    await expect(repository.get("diagram-1")).resolves.toMatchObject({
      title: "After",
      updatedAt: "2026-07-06T00:00:00.000Z",
    });
  });
});

describe("createIndexedDbDiagramRepository sequence diagrams", () => {
  afterEach(() => {
    indexedDB.deleteDatabase("test-sagyoba");
  });

  it("creates a sequence diagram from a template", async () => {
    const repository = createIndexedDbFileRepository({
      databaseName: "test-sagyoba",
      indexedDb: indexedDB,
      createId: () => "sequence-1",
      now: () => "2026-07-05T00:00:00.000Z",
    });

    const diagram = await repository.createFromTemplate({
      template: sequenceDiagramTemplate,
      title: "ログインシーケンス",
    });

    await expect(repository.get(diagram.id)).resolves.toMatchObject({
      participants: sequenceDiagramTemplate.participants,
      title: "ログインシーケンス",
      type: "sequence",
    });
    await expect(repository.list()).resolves.toEqual([
      {
        id: "sequence-1",
        title: "ログインシーケンス",
        type: "sequence",
        updatedAt: "2026-07-05T00:00:00.000Z",
      },
    ]);
  });
});

describe("createIndexedDbDiagramRepository deletion", () => {
  afterEach(() => {
    indexedDB.deleteDatabase("test-sagyoba");
  });

  it("deletes a diagram", async () => {
    const repository = createIndexedDbFileRepository({
      databaseName: "test-sagyoba",
      indexedDb: indexedDB,
      createId: () => "diagram-1",
      now: () => "2026-07-05T00:00:00.000Z",
    });

    await repository.createFromTemplate({
      template: sampleFlowchart,
      title: "Before",
    });

    await repository.delete("diagram-1");

    await expect(repository.get("diagram-1")).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([]);
  });
});

describe("createIndexedDbDiagramRepository groups", () => {
  afterEach(() => {
    indexedDB.deleteDatabase("test-sagyoba");
  });

  it("saves and reads diagram groups", async () => {
    const repository = createIndexedDbFileRepository({
      databaseName: "test-sagyoba",
      indexedDb: indexedDB,
      createId: () => "diagram-1",
      now: () => "2026-07-05T00:00:00.000Z",
    });
    const diagram = {
      ...sampleFlowchart,
      groups: [{ id: "screening", label: "Screening", order: 1 }],
      nodes: [
        { ...sampleFlowchart.nodes[0], groupId: "screening" },
        sampleFlowchart.nodes[1],
        sampleFlowchart.nodes[2],
        sampleFlowchart.nodes[3],
      ],
    };

    await repository.save(diagram);

    const savedDiagram = await repository.get("sample-flowchart");

    expect(savedDiagram).toMatchObject({
      groups: [{ id: "screening", label: "Screening", order: 1 }],
      type: "flowchart",
    });
    expect(savedDiagram).toHaveProperty("nodes.0.groupId", "screening");
    expect(savedDiagram).toHaveProperty("nodes.0.id", "node_1");
  });
});

describe("createIndexedDbDiagramRepository validation", () => {
  afterEach(() => {
    indexedDB.deleteDatabase("test-sagyoba");
  });

  it("ignores diagrams with duplicate node ids", async () => {
    const repository = createRepository();

    await repository.save({
      ...sampleFlowchart,
      nodes: [...sampleFlowchart.nodes, { ...sampleFlowchart.nodes[0], label: "Duplicated node" }],
    });

    await expect(repository.get(sampleFlowchart.id)).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([]);
  });

  it("ignores diagrams with duplicate group ids", async () => {
    const repository = createRepository();

    await repository.save({
      ...sampleFlowchart,
      groups: [
        { id: "screening", label: "Screening", order: 1 },
        { id: "screening", label: "Duplicated", order: 2 },
      ],
    });

    await expect(repository.get(sampleFlowchart.id)).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([]);
  });

  it("ignores diagrams with duplicate edge ids", async () => {
    const repository = createRepository();

    await repository.save({
      ...sampleFlowchart,
      edges: [...sampleFlowchart.edges, { ...sampleFlowchart.edges[0], label: "Duplicated edge" }],
    });

    await expect(repository.get(sampleFlowchart.id)).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([]);
  });

  it("ignores diagrams where nodes and groups share ids", async () => {
    const repository = createRepository();

    await repository.save({
      ...sampleFlowchart,
      groups: [{ id: sampleFlowchart.nodes[0].id, label: "Duplicated", order: 1 }],
    });

    await expect(repository.get(sampleFlowchart.id)).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([]);
  });

  it("ignores diagrams with unknown node group references", async () => {
    const repository = createRepository();

    await repository.save({
      ...sampleFlowchart,
      nodes: [
        { ...sampleFlowchart.nodes[0], groupId: "missing-group" },
        sampleFlowchart.nodes[1],
        sampleFlowchart.nodes[2],
        sampleFlowchart.nodes[3],
      ],
    });

    await expect(repository.get(sampleFlowchart.id)).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([]);
  });

  it("ignores diagrams with unknown edge endpoints", async () => {
    const repository = createRepository();

    await repository.save({
      ...sampleFlowchart,
      edges: [
        {
          ...sampleFlowchart.edges[0],
          to: { id: "missing-node", type: "node" },
        },
      ],
    });

    await expect(repository.get(sampleFlowchart.id)).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([]);
  });
});

function createRepository() {
  return createIndexedDbFileRepository({
    databaseName: "test-sagyoba",
    indexedDb: indexedDB,
    createId: () => "diagram-1",
    now: () => "2026-07-05T00:00:00.000Z",
  });
}
