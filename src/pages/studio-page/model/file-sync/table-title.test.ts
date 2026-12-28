import { expect, it } from "vite-plus/test";
import {
  importDiagramFile,
  retitleStudioFile,
  type StudioFile,
} from "../../../../entities/studio-file";
import { AnswersSchema, type SyncedAnswers } from "#shared/sync-protocol.ts";
import type { FileWriteRequest } from "#shared/synced-file.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { createAnswerStore } from "../../../../shared/api";
import { FileSyncSession } from "./file-sync-session";
import { toFile, toFiles } from "./file-sync-test-session";
import type { SyncRecord } from "./sync-record-storage";
import { toAnswersReceiver } from "./use-connection";
import { readTableTitle, toCopiedAnswers, withTableTitle } from "./table-title";

const name = SyncedFileNameSchema.parse("読書.tsv");
const toTitle = (title: string): SyncedAnswers => ({
  answers: AnswersSchema.parse({ title }),
  name,
});

/** ブラウザに残った表と記録を渡すと、ページを開き直したことになる。 */
function setup(saved: { records: Map<string, SyncRecord>; table: StudioFile | undefined }) {
  const sent: SyncedAnswers[] = [];
  const writes: FileWriteRequest[] = [];
  const store = createAnswerStore((answers) => {
    sent.push(answers);
    return true;
  });
  const save = (table: StudioFile) => {
    saved.table = table;
    session.notifySaved(table);
  };
  const session: FileSyncSession = new FileSyncSession({
    applyDiagram: (_id, update) => {
      const next = update(saved.table);
      if (next !== undefined) save(next);
      return Promise.resolve();
    },
    importText: importDiagramFile,
    onChangesApplied: () => {},
    onFileCreated: () => {},
    onFilesRemoved: () => Promise.resolve(),
    onProblem: () => {},
    records: {
      read: (key) => saved.records.get(key),
      remove: (key) => {
        saved.records.delete(key);
      },
      write: (key, record) => {
        saved.records.set(key, record);
      },
    },
    sendWrite: (request) => {
      writes.push(request);
    },
    tableTitles: store,
  });
  const open = async () => {
    await session.receiveFiles(toFiles("dir", [toFile("r1", "題名\n本\n", name)]), []);
    await session.files.showTableTitle(name);
  };
  const read = () => {
    if (saved.table === undefined) throw new Error("表がありません");
    return saved.table;
  };
  return { open, read, save, sent, session, store, writes };
}

const toEmpty = () => ({ records: new Map<string, SyncRecord>(), table: undefined });

it("keeps the name given to a table outside its file", async () => {
  const { open, read, save, sent, session, writes } = setup(toEmpty());
  await open();
  expect(read().title).toBe("読書");
  expect(sent).toEqual([]);

  save(retitleStudioFile(read(), "今年の本"));
  expect(sent).toEqual([toTitle("今年の本")]);
  expect(writes).toEqual([]);

  await session.receiveFile(toFile("r2", "題名\n別の本\n", name));
  expect(read()).toMatchObject({ text: "題名\n別の本\n", title: "今年の本" });
  expect(sent).toHaveLength(1);
});

it("follows a name given somewhere else, also while the page was closed", async () => {
  const saved = toEmpty();
  const first = setup(saved);
  await first.open();
  first.store.receive(toTitle("本棚"));
  await first.session.files.showTableTitle(name);
  expect(first.read().title).toBe("本棚");

  const second = setup(saved);
  second.store.receiveAll([toTitle("積読")]);
  await second.open();
  expect(second.read().title).toBe("積読");
  expect([...first.sent, ...second.sent]).toEqual([]);
});

it("keeps a new name while a late notice of the name before it arrives", async () => {
  const { open, read, save, sent, session, store } = setup(toEmpty());
  await open();
  save(retitleStudioFile(read(), "読書リスト"));
  const tasks: (() => Promise<void> | void)[] = [];
  const receive = toAnswersReceiver({ answerStore: store, session }, (task) => {
    tasks.push(task);
  });

  // 新しい名前の保存が終わる前に、前の名前の知らせが届く。
  receive(toTitle("読書リスト"));
  expect(tasks).toEqual([]);
  save(retitleStudioFile(read(), "今年の本"));
  // 保存が終わった後に届いても、変わらない。
  receive(toTitle("読書リスト"));
  expect(tasks).toEqual([]);
  expect(sent).toEqual([toTitle("読書リスト"), toTitle("今年の本")]);

  receive(toTitle("本棚"));
  await Promise.all(
    tasks.map(async (task) => {
      await task();
    }),
  );
  expect(read().title).toBe("本棚");
});

it("reads the name only for a table, and leaves it out of a copy", async () => {
  const { store } = setup(toEmpty());
  const page = SyncedFileNameSchema.parse("form.html");
  const answers = AnswersSchema.parse({ "tint:状態": true, title: "課長" });
  store.receiveAll([
    { answers, name: page },
    { answers: AnswersSchema.parse({ title: " " }), name },
  ]);
  const html = withTableTitle(store, await importDiagramFile("<title>申込</title>", page), page);
  expect(html.title).toBe("申込");
  expect(readTableTitle(store, name)).toBe("読書");
  expect(toCopiedAnswers(name, answers)).toEqual({ "tint:状態": true });
  expect(toCopiedAnswers(page, answers)).toEqual(answers);
});
