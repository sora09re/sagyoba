import { afterEach, expect, it } from "vite-plus/test";
import { indexedDB } from "fake-indexeddb";
import { generateDiagramMermaid } from "./diagram-mermaid";
import { createIndexedDbFileRepository } from "./indexed-db-file-repository";
import { sampleFlowchart } from "../../../entities/flowchart/model/sample-flowchart-fixture";

const databaseName = "test-sagyoba-stored-edges";
const repository = createIndexedDbFileRepository({ databaseName, indexedDb: indexedDB });

afterEach(() => {
  indexedDB.deleteDatabase(databaseName);
});

it.each([
  { ends: { fromNodeId: "node_1", toNodeId: "node_3" }, line: "node_1 --> node_3" },
  { ends: { fromNodeId: "group_1", toNodeId: "node_3" }, line: "group_1 --> node_3" },
  {
    ends: {
      from: { id: "group_1", type: "group" },
      fromNodeId: "node_1",
      to: { id: "node_4", type: "node" },
      toNodeId: "node_3",
    },
    line: "group_1 --> node_4",
  },
])("reads an edge saved by an older version as $line", async ({ ends, line }) => {
  await putStoredFile({
    ...sampleFlowchart,
    edges: [{ ...ends, id: "edge_1", label: "", order: 1, type: "normal-arrow" }],
    groups: [{ id: "group_1", label: "Group", order: 1 }],
  });

  const file = await repository.get(sampleFlowchart.id);

  expect(generateDiagramMermaid(file!)).toContain(line);
  await expect(repository.list()).resolves.toHaveLength(1);
});

it("ignores a saved edge whose old end points to a missing element", async () => {
  await putStoredFile({
    ...sampleFlowchart,
    edges: [
      {
        fromNodeId: "missing",
        id: "edge_1",
        label: "",
        order: 1,
        toNodeId: "node_3",
        type: "normal-arrow",
      },
    ],
  });

  await expect(repository.get(sampleFlowchart.id)).resolves.toBeUndefined();
});

/** 今の型では書けない古い形の図を、保存先に直接入れる。 */
async function putStoredFile(file: object): Promise<void> {
  await repository.list();
  await new Promise<void>((resolve, reject) => {
    const opening = indexedDB.open(databaseName);
    opening.addEventListener("error", () => {
      reject(opening.error ?? new Error("Failed to open IndexedDB."));
    });
    opening.addEventListener("success", () => {
      const database = opening.result;
      const transaction = database.transaction("diagrams", "readwrite");
      transaction.objectStore("diagrams").put(file);
      transaction.addEventListener("complete", () => {
        database.close();
        resolve();
      });
    });
  });
}
