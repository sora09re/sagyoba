import { afterEach, describe, expect, it } from "vite-plus/test";
import { indexedDB } from "fake-indexeddb";
import { createIndexedDbFileRepository } from "./indexed-db-file-repository";
import { classDiagramTemplate } from "@/entities/class-diagram/@x/studio-file";

describe("createIndexedDbDiagramRepository text diagrams", () => {
  afterEach(() => {
    indexedDB.deleteDatabase("test-sagyoba");
  });

  it("creates a class diagram from a template", async () => {
    const repository = createIndexedDbFileRepository({
      databaseName: "test-sagyoba",
      indexedDb: indexedDB,
      createId: () => "class-1",
      now: () => "2026-07-09T00:00:00.000Z",
    });

    const diagram = await repository.createFromTemplate({
      template: classDiagramTemplate,
      title: "ドメインモデル",
    });

    await expect(repository.get(diagram.id)).resolves.toMatchObject({
      classModel: classDiagramTemplate.classModel,
      title: "ドメインモデル",
      type: "class",
    });
    await expect(repository.list()).resolves.toEqual([
      {
        id: "class-1",
        title: "ドメインモデル",
        kind: "diagram",
        updatedAt: "2026-07-09T00:00:00.000Z",
      },
    ]);
  });
});
