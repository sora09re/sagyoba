import type { StudioFileRepository } from "./studio-file-repository";
import {
  createStudioFileFromTemplate,
  toStudioFileSummary,
  withUpdatedAt,
} from "../flowchart/flowchart-diagram";
import { readStoredFile } from "./stored-file";
import type { StudioFile } from "./types";

const defaultDatabaseName = "sagyoba";
const databaseVersion = 1;
const diagramStoreName = "diagrams";

export type IndexedDbFileRepositoryOptions = {
  readonly databaseName?: string;
  readonly indexedDb?: IDBFactory;
  readonly createId?: () => string;
  readonly now?: () => string;
};

export function createIndexedDbFileRepository(
  options: IndexedDbFileRepositoryOptions = {},
): StudioFileRepository {
  const databaseName = options.databaseName ?? defaultDatabaseName;
  const indexedDb = options.indexedDb ?? globalThis.indexedDB;
  const createId = options.createId ?? createDefaultId;
  const now = options.now ?? createNow;

  return {
    async createFromTemplate(input) {
      const diagram = createStudioFileFromTemplate(input.template, {
        id: input.id ?? createId(),
        title: input.title,
        now: now(),
      });

      await putDiagram(indexedDb, databaseName, diagram);

      return diagram;
    },

    delete(id) {
      return deleteFile(indexedDb, databaseName, id);
    },

    get(id) {
      return getDiagram(indexedDb, databaseName, id);
    },

    async list() {
      const diagrams = await getAllDiagrams(indexedDb, databaseName);

      return diagrams
        .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .map((diagram) => toStudioFileSummary(diagram));
    },

    async save(diagram) {
      const nextDiagram = withUpdatedAt(diagram, now());

      await putDiagram(indexedDb, databaseName, nextDiagram);

      return nextDiagram;
    },
  };
}

function openDatabase(indexedDb: IDBFactory, databaseName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDb.open(databaseName, databaseVersion);

    request.addEventListener("upgradeneeded", () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(diagramStoreName)) {
        database.createObjectStore(diagramStoreName, { keyPath: "id" });
      }
    });
    request.addEventListener("error", () => {
      reject(request.error ?? new Error("Failed to open IndexedDB."));
    });
    request.addEventListener("success", () => {
      resolve(request.result);
    });
  });
}

async function deleteFile(indexedDb: IDBFactory, databaseName: string, id: string): Promise<void> {
  const database = await openDatabase(indexedDb, databaseName);

  try {
    await runStoreRequest(database, "readwrite", (store) => store.delete(id));
  } finally {
    database.close();
  }
}

async function putDiagram(
  indexedDb: IDBFactory,
  databaseName: string,
  diagram: StudioFile,
): Promise<void> {
  const database = await openDatabase(indexedDb, databaseName);

  try {
    await runStoreRequest(database, "readwrite", (store) => store.put(diagram));
  } finally {
    database.close();
  }
}

async function getDiagram(
  indexedDb: IDBFactory,
  databaseName: string,
  id: string,
): Promise<StudioFile | undefined> {
  const database = await openDatabase(indexedDb, databaseName);

  try {
    return readStoredFile(await runStoreRequest(database, "readonly", (store) => store.get(id)));
  } finally {
    database.close();
  }
}

async function getAllDiagrams(
  indexedDb: IDBFactory,
  databaseName: string,
): Promise<readonly StudioFile[]> {
  const database = await openDatabase(indexedDb, databaseName);

  try {
    const diagrams = await runStoreRequest(database, "readonly", (store) => store.getAll());

    if (!Array.isArray(diagrams)) {
      return [];
    }

    return diagrams.flatMap((diagram) => readStoredFile(diagram) ?? []);
  } finally {
    database.close();
  }
}

function runStoreRequest(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  createRequest: (store: IDBObjectStore) => IDBRequest,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(diagramStoreName, mode);
    const store = transaction.objectStore(diagramStoreName);
    const request = createRequest(store);

    request.addEventListener("error", () => {
      reject(request.error ?? new Error("IndexedDB request failed."));
    });
    request.addEventListener("success", () => {
      resolve(request.result);
    });
    transaction.addEventListener("error", () => {
      reject(transaction.error ?? new Error("IndexedDB transaction failed."));
    });
  });
}

function createDefaultId(): string {
  return globalThis.crypto.randomUUID();
}

function createNow(): string {
  return new Date().toISOString();
}
