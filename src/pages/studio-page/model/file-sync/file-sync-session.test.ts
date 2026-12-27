import { describe, expect, it } from "vite-plus/test";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { id, name, setup, toFile, toFiles, toWritten } from "./file-sync-test-session";

describe("file sync session", () => {
  it("opens a file without writing it back, and writes only layout lines when a box moves", async () => {
    const { move, open, state } = setup();
    await open();
    expect(state.writes).toEqual([]);
    move(50);
    expect(state.writes).toEqual([
      { baseRevision: "r1", name, text: "A,B\n  %% layout A 50 0\n  %% layout B 300 0\n" },
    ]);
  });

  it("sends one write at a time and then the latest edit", async () => {
    const { move, open, session, state } = setup();
    await open();
    move(1);
    move(2);
    move(3);
    expect(state.writes).toHaveLength(1);
    await session.receiveWriteResult(toWritten("r2"));
    expect(state.writes).toHaveLength(2);
    expect(state.writes[1].baseRevision).toBe("r2");
    expect(state.writes[1].text).toContain("layout A 3 0");
  });

  it("keeps positions of existing boxes when a file change adds a box without layout lines", async () => {
    const { open, read, session, state } = setup();
    await open();
    await session.receiveFile(toFile("r2", "A,B,C"));
    const nodes = read().nodes;
    expect(nodes.slice(0, 2).map((node) => node.position)).toEqual([
      { x: 0, y: 0 },
      { x: 300, y: 0 },
    ]);
    expect(nodes[2].position).not.toEqual({ x: 0, y: 0 });
    expect(state.writes).toEqual([]);
  });

  it("restores the earlier text when a file change is undone", async () => {
    const { open, read, session, state } = setup();
    await open();
    const before = read();
    await session.receiveFile(toFile("r2", "A,B,C"));
    session.notifySaved(before);
    expect(state.writes).toEqual([
      { baseRevision: "r2", name, text: "A,B\n  %% layout A 0 0\n  %% layout B 300 0\n" },
    ]);
  });

  it("applies a change of the direction alone", async () => {
    const { open, read, session } = setup();
    await open();
    await session.receiveFile(toFile("r2", "A,B\nLR"));
    expect(read().direction).toBe("LR");
  });
});

describe("file sync session conflicts", () => {
  it("stops instead of overwriting when both sides changed, and lets the user pick either", async () => {
    const first = setup();
    await first.open();
    first.move(50);
    await first.session.receiveWriteResult({
      file: toFile("r9", "A,B,C"),
      kind: "conflict",
      name,
    });
    expect(first.state.problem?.kind).toBe("conflict");
    expect(first.ids()).toEqual(["A", "B"]);
    first.move(60);
    expect(first.state.writes).toHaveLength(1);
    first.session.keepDiagram(first.read());
    expect(first.state.writes[1].baseRevision).toBe("r9");
    expect(first.state.writes[1].text).toContain("layout A 60 0");

    const second = setup();
    await second.open();
    second.move(50);
    await second.session.receiveWriteResult({
      file: toFile("r9", "A,B,C"),
      kind: "conflict",
      name,
    });
    await second.session.keepFile(id);
    expect(second.ids()).toEqual(["A", "B", "C"]);
    expect(second.state.problem).toBeUndefined();
  });

  it("detects an edit that has not been reported as saved yet", async () => {
    const { ids, open, read, session, state } = setup();
    await open();
    state.diagram = {
      ...read(),
      nodes: read().nodes.map((node) => Object.assign({}, node, { label: `${node.label}!` })),
    };
    await session.receiveFile(toFile("r2", "A,B,C"));
    expect(state.problem?.kind).toBe("conflict");
    expect(ids()).toEqual(["A", "B"]);
  });

  it("keeps the last diagram while the file cannot be read, and recovers", async () => {
    const { ids, open, session, state } = setup();
    await open();
    await session.receiveFile(toFile("r2", "!"));
    expect(state.problem).toMatchObject({ kind: "invalid", message: "読めません" });
    expect(ids()).toEqual(["A", "B"]);
    await session.receiveFile(toFile("r3", "A,B,C"));
    expect(state.problem).toBeUndefined();
    expect(ids()).toEqual(["A", "B", "C"]);
  });
});

describe("file sync session reopening", () => {
  it("after reopening, applies file changes and writes edits that never reached the file", async () => {
    const before = setup();
    await before.open();
    const closed = setup(before.records, before.read());
    await closed.open("r2", "A,B,C");
    expect(closed.ids()).toEqual(["A", "B", "C"]);
    expect(closed.state.problem).toBeUndefined();

    const offline = setup();
    await offline.open();
    offline.move(70);
    const reopened = setup(offline.records, offline.read());
    await reopened.open();
    expect(reopened.state.writes).toHaveLength(1);
    expect(reopened.state.writes[0].text).toContain("layout A 70 0");
  });

  it("opens only files created after the sync started, and removes deleted files", async () => {
    const { open, session, state } = setup();
    await open();
    expect(state.created).toEqual([]);
    await session.receiveRemoval(name);
    expect(state.problem).toBeUndefined();
    expect(state.removed).toEqual([id]);
    // 同じ中身で作り直されたファイルも、また読む。
    await session.receiveFile(toFile("r1", "A,B"));
    expect(state.created).toEqual([id]);
    state.created = [];
    state.diagram = undefined;
    await session.receiveFile(toFile("n1", "A", SyncedFileNameSchema.parse("new.mmd")));
    expect(state.created).toEqual(["file:dir:new.mmd"]);
  });
});

describe("file sync session reconnecting", () => {
  const moved = "A,B\n  %% layout A 50 0\n  %% layout B 300 0\n";

  it("sends edits made while disconnected only after reconnecting", async () => {
    const { move, open, session, state } = setup();
    await open();
    session.disconnect();
    move(50);
    expect(state.writes).toEqual([]);
    await open();
    expect(state.writes).toEqual([{ baseRevision: "r1", name, text: moved }]);
  });

  it("recognizes a write whose result was lost, and resends one that never arrived", async () => {
    const arrived = setup();
    await arrived.open();
    arrived.move(50);
    arrived.session.disconnect();
    await arrived.open("r2", moved);
    expect(arrived.state.problem).toBeUndefined();
    expect(arrived.state.writes).toHaveLength(1);
    arrived.move(60);
    expect(arrived.state.writes[1].baseRevision).toBe("r2");

    const lost = setup();
    await lost.open();
    lost.move(50);
    lost.session.disconnect();
    await lost.open();
    expect(lost.state.writes).toHaveLength(2);
    expect(lost.state.writes[1]).toEqual({ baseRevision: "r1", name, text: moved });
  });

  it("stops when the file also changed while disconnected", async () => {
    const { ids, move, open, session, state } = setup();
    await open();
    session.disconnect();
    move(50);
    await open("r2", "A,B,C");
    expect(state.problem?.kind).toBe("conflict");
    expect(state.writes).toEqual([]);
    expect(ids()).toEqual(["A", "B"]);
  });

  it("never writes or deletes by a diagram of another directory", async () => {
    const { move, open, session, state } = setup();
    expect(session.files.toSyncedName(id)).toBeUndefined();
    await open();
    expect(session.files.toSyncedName(id)).toBe(name);
    session.disconnect();
    await session.receiveFiles(toFiles("other", []), [id]);
    move(50);
    expect(state.writes).toEqual([]);
    expect(session.files.toSyncedName(id)).toBeUndefined();
    expect(state.problem).toBeUndefined();
  });
});

it("does not bring back an old color when an edit is undone after the file changed the color", async () => {
  const { open, read, session, state } = setup();
  await open("r1", "A,B");
  const before = read();
  await session.receiveFile(toFile("r2", "A,B,C"));
  await session.receiveFile(toFile("r3", "A,B,C\n  style A fill:#f00"));
  session.notifySaved(before);
  expect(state.writes[0].text).toContain("style A fill:#f00");
});
