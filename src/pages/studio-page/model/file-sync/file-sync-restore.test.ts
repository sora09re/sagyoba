import { describe, expect, it } from "vite-plus/test";
import { id, name, setup, toFile, toFiles, toWritten } from "./file-sync-test-session";

describe("restoring a deleted diagram", () => {
  it("writes the file again with the text it had before the deletion", async () => {
    const { open, read, session, state } = setup();
    const text = "A,B\n  %% note\n  %% layout A 0 0\n  %% layout B 300 0\n";
    await open("r1", text);
    const restoreFile = session.forget(id);
    restoreFile(read());

    expect(state.writes).toEqual([{ baseRevision: undefined, name, text }]);
    // 消したときの知らせが遅れて届いても、ファイルがなくなったとは言わない。
    await session.receiveRemoval(name);
    expect(state.problem).toBeUndefined();
    await session.receiveWriteResult(toWritten("r1"));
    expect(state.problem).toBeUndefined();
  });

  it("does not overwrite a file created with the same name in the meantime", async () => {
    const { open, read, session, state } = setup();
    await open();
    session.forget(id)(read());
    await session.receiveWriteResult({
      file: toFile("r2", "A,C\n"),
      kind: "conflict",
      name,
    });

    expect(state.problem).toEqual({ kind: "conflict", name });
  });

  it("ignores a change notice of the deleted file that arrives late", async () => {
    const { open, read, session, state } = setup();
    const text = "A,B\n";
    await open("r1", text);
    const restoreFile = session.forget(id);
    const before = read();
    state.diagram = undefined;
    // 消す前に送られた知らせが、消した後で順番に届く。
    await session.receiveFile(toFile("r1", text));
    await session.receiveRemoval(name);

    expect(state.diagram).toBeUndefined();
    expect(state.problem).toBeUndefined();
    restoreFile(before);
    await session.receiveWriteResult(toWritten("r1"));
    expect(state.problem).toBeUndefined();
  });

  it("does not bring back a diagram deleted while a change was being read", async () => {
    const { open, session, state } = setup();
    await open();
    const receiving = session.receiveFile(toFile("r2", "A,B,C\n"));
    session.forget(id);
    state.diagram = undefined;
    await receiving;

    expect(state.diagram).toBeUndefined();
  });

  it("opens a file created again with the same name after the deletion", async () => {
    const { ids, open, session } = setup();
    await open("r1", "A,B\n");
    session.forget(id);
    await session.receiveRemoval(name);
    await session.receiveFile(toFile("r1", "A,B\n"));

    expect(ids()).toEqual(["A", "B"]);
    expect(session.files.has(id)).toBe(true);
  });

  it("does not write into another directory", async () => {
    const { open, read, session, state } = setup();
    await open();
    const restoreFile = session.forget(id);
    await session.receiveFiles(toFiles("other", []), []);
    restoreFile(read());

    expect(state.writes).toEqual([]);
  });
});
