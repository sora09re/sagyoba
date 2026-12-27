import { describe, expect, it } from "vite-plus/test";
import { toNewFileName } from "./file-identity";
import { FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { id, name, setup, toFiles } from "./file-sync-test-session";

describe("diagrams that start as files", () => {
  it("has no file before the first connection, and then picks names no file uses", async () => {
    const { open, session } = setup();
    expect(session.files.create("a", [])).toBeUndefined();
    await open();
    expect(session.files.create("a", [])?.name).toBe("a-2.mmd");
    expect(session.files.create("a", [])?.name).toBe("a-3.mmd");
    expect(session.files.create("b", ["B.mmd"])?.name).toBe("b-2.mmd");
    expect(session.files.create("a/b..", [])?.name).toBe("a b.mmd");
  });

  it("treats names that differ only in case or Unicode form as the same file", () => {
    expect(toNewFileName("Order", ["order.mmd"])).toBe("Order-2.mmd");
    expect(toNewFileName("ガ", [`${"ガ".normalize("NFD")}.mmd`])).toBe("ガ-2.mmd");
    expect(toNewFileName("  ", [])).toBe("diagram.mmd");
  });

  it("writes an imported text as it was, adding only the layout lines", async () => {
    const source = setup();
    await source.open("r1", "A,B");
    const diagram = { ...source.read(), id: "file:dir:new.mmd" };
    const { open, session, state } = setup();
    await open();
    session.startFile(diagram, SyncedFileNameSchema.parse("new.mmd"), {
      source: { diagram, text: FileTextSchema.parse("A,B\n  %% コメント") },
    });
    expect(state.writes).toHaveLength(1);
    expect(state.writes[0]).toMatchObject({ baseRevision: undefined, name: "new.mmd" });
    expect(state.writes[0].text).toMatch(/^A,B\n {2}%% コメント\n {2}%% layout A /u);
  });

  it("writes a diagram made while disconnected, even after the page was reloaded", async () => {
    const { open, read } = setup();
    await open();
    const reloaded = setup(undefined, read());
    await reloaded.session.receiveFiles(toFiles("dir", []), [id]);
    expect(reloaded.state.problem).toBeUndefined();
    expect(reloaded.state.writes).toHaveLength(1);
    expect(reloaded.state.writes[0].name).toBe(name);
  });

  it("removes a file that was deleted elsewhere while the page was closed, without asking", async () => {
    const { open, read, records } = setup();
    await open();
    const reloaded = setup(records, read());
    await reloaded.session.receiveFiles(toFiles("dir", []), [id]);
    expect(reloaded.state.removed).toEqual([id]);
    expect(reloaded.state.problem).toBeUndefined();
    expect(reloaded.state.writes).toEqual([]);
    expect(records.size).toBe(0);
  });

  it("asks about a deleted file when it has edits that never reached the file", async () => {
    const { move, open, read, records, session } = setup();
    await open();
    session.disconnect();
    move(70);
    const reloaded = setup(records, read());
    await reloaded.session.receiveFiles(toFiles("dir", []), [id]);
    expect(reloaded.state.problem?.kind).toBe("missing");
    expect(reloaded.state.removed).toEqual([]);
    expect(reloaded.state.writes).toEqual([]);
  });

  it("does not stop when another tab already stored the same diagram", async () => {
    const { open, read } = setup();
    await open();
    const otherTab = setup(undefined, read());
    await otherTab.open();
    expect(otherTab.state.problem).toBeUndefined();
    expect(otherTab.state.writes).toEqual([]);
  });
});
