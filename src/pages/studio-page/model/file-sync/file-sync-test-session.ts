import { blankFlowchartTemplate, type FlowchartDiagram } from "../../../../entities/flowchart";
import type { FileWriteRequest, SyncedFile } from "#shared/synced-file.ts";
import {
  FileRevisionSchema,
  FileTextSchema,
  FolderKeySchema,
  SyncedFileNameSchema,
  WrittenAtSchema,
} from "#shared/values.ts";
import type { FileSyncProblem } from "./file-sync-entry";
import { FileSyncSession } from "./file-sync-session";
import type { SyncRecord } from "./sync-record-storage";

export const name = SyncedFileNameSchema.parse("a.mmd");
export const id = "file:dir:a.mmd";

export const toFile = (revision: string, text: string, fileName = name): SyncedFile => ({
  name: fileName,
  revision: FileRevisionSchema.parse(revision),
  text: FileTextSchema.parse(text),
  writtenAt: WrittenAtSchema.parse("2026-01-01T00:00:00.000Z"),
});

/** 書けたという、サーバーの返事。 */
export const toWritten = (revision: string) => ({
  kind: "written" as const,
  name,
  revision: FileRevisionSchema.parse(revision),
});

/** フォルダにつないだときに届く一覧。 */
export const toFiles = (directoryKey: string, files: readonly SyncedFile[]) => ({
  directoryKey: FolderKeySchema.parse(directoryKey),
  files,
});

/** テスト用の読み込み。「A,B」のように箱の ID を並べたテキストを図にする（「!」は読めないファイル）。 */
function toDiagram(text: string): FlowchartDiagram {
  if (text.startsWith("!")) throw new Error("読めません");
  const ids = text.split("\n")[0].split(",");
  const direction = text.endsWith("LR") ? "LR" : blankFlowchartTemplate.direction;
  return {
    ...blankFlowchartTemplate,
    direction,
    edges: [],
    groups: [],
    id: "imported",
    nodes: ids.map((nodeId, order) => ({
      id: nodeId,
      label: nodeId,
      order,
      position: { x: 0, y: 0 },
      shape: "process",
    })),
    title: "インポートしたフローチャート",
  };
}

/** テスト用の同期。送った書き込みと、知らせた問題を覚える。 */
export function setup(records = new Map<string, SyncRecord>(), stored?: FlowchartDiagram) {
  const state = {
    created: [] as string[],
    diagram: stored,
    removed: [] as string[],
    problem: undefined as FileSyncProblem | undefined,
    writes: [] as FileWriteRequest[],
  };
  const session: FileSyncSession = new FileSyncSession({
    applyDiagram: (_id, update) => {
      const next = update(state.diagram);
      if (next?.type === "flowchart") {
        state.diagram = next;
        session.notifySaved(next);
      }
      return Promise.resolve();
    },
    importText: (text) => Promise.resolve().then(() => toDiagram(text)),
    onChangesApplied: () => {},
    onFileCreated: (createdId) => {
      state.created.push(createdId);
    },
    onFilesRemoved: (ids) => {
      state.removed.push(...ids);
      state.diagram = undefined;
      return Promise.resolve();
    },
    onProblem: (_id, problem) => {
      state.problem = problem;
    },
    records: {
      read: (key) => records.get(key),
      remove: (key) => {
        records.delete(key);
      },
      write: (key, record) => {
        records.set(key, record);
      },
    },
    sendWrite: (request) => {
      state.writes.push(request);
    },
    tableTitles: { read: () => ({}), write: () => {} },
  });
  const read = () => {
    if (state.diagram === undefined) throw new Error("図がありません");
    return state.diagram;
  };
  const move = (x: number) => {
    state.diagram = {
      ...read(),
      nodes: read().nodes.map((node) =>
        node.id === "A" ? Object.assign({}, node, { position: { x, y: 0 } }) : node,
      ),
    };
    session.notifySaved(state.diagram);
  };
  const open = (revision = "r1", text = "A,B\n  %% layout A 0 0\n  %% layout B 300 0\n") =>
    session.receiveFiles(toFiles("dir", [toFile(revision, text)]), []);
  const ids = () => read().nodes.map((node) => node.id);
  return { ids, move, open, read, records, session, state };
}
