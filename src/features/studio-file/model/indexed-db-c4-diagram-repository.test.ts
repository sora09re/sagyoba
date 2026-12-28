import { afterEach, describe, expect, it } from "vite-plus/test";
import { indexedDB } from "fake-indexeddb";
import { c4ContainerTemplate } from "../../../entities/flowchart";
import { createIndexedDbFileRepository } from "./indexed-db-file-repository";
import { sampleFlowchart } from "../../../entities/flowchart/model/sample-flowchart-fixture";

describe("createIndexedDbDiagramRepository with C4 and removed modes", () => {
  afterEach(() => {
    indexedDB.deleteDatabase("test-sagyoba");
  });

  it("creates C4 diagrams with their element details and reads them back", async () => {
    const repository = createRepository();

    const diagram = await repository.createFromTemplate({
      template: c4ContainerTemplate,
      title: "注文システムのコンテナ",
    });

    await expect(repository.get(diagram.id)).resolves.toEqual(diagram);
    expect(diagram).toMatchObject({
      edges: c4ContainerTemplate.edges,
      groups: c4ContainerTemplate.groups,
      mode: "c4-container",
      nodes: c4ContainerTemplate.nodes,
    });
  });

  it("skips saved diagrams whose mode was removed, without failing to load the others", async () => {
    const repository = createRepository();

    await repository.save(sampleFlowchart);
    await putRawDiagram({
      ...sampleFlowchart,
      id: "removed-mode",
      mode: "event-storming",
      nodes: [{ ...sampleFlowchart.nodes[0], kind: "event" }],
    });

    await expect(repository.get("removed-mode")).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([
      expect.objectContaining({ id: sampleFlowchart.id }),
    ]);
  });
});

/** アプリの型を通さずに、IndexedDB へそのままの記録を書き込む。 */
async function putRawDiagram(record: Record<string, unknown>): Promise<void> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("test-sagyoba", 1);

    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      reject(request.error ?? new Error("Failed to open IndexedDB."));
    });
  });

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction("diagrams", "readwrite");

    transaction.objectStore("diagrams").put(record);
    transaction.addEventListener("complete", () => {
      resolve();
    });
    transaction.addEventListener("error", () => {
      reject(transaction.error ?? new Error("Failed to write IndexedDB."));
    });
  });
  database.close();
}

function createRepository() {
  return createIndexedDbFileRepository({
    databaseName: "test-sagyoba",
    indexedDb: indexedDB,
    createId: () => "diagram-1",
    now: () => "2026-07-05T00:00:00.000Z",
  });
}
