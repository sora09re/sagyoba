import { describe, expect, it } from "vite-plus/test";
import { id, name, setup, toFile, toWritten } from "./file-sync-test-session";

const text = "A,B\n  %% layout A 0 0\n  %% layout B 300 0\n";
/** 読む処理が終わり、書き込みが送られるまで待つ。 */
const settle = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve);
  });

describe("writing the source of a file", () => {
  it("writes the text as it is, and then shows it in the diagram", async () => {
    const { ids, open, session, state } = setup();
    await open();
    const next = `A,B,C\n  %% note\n`;
    const result = session.writeSource(id, text, next);
    await settle();
    expect(state.writes).toStrictEqual([{ baseRevision: "r1", name, text: next }]);
    await session.receiveWriteResult(toWritten("r2"));

    await expect(result).resolves.toStrictEqual({ kind: "written" });
    expect(ids()).toStrictEqual(["A", "B", "C"]);
    expect(state.writes).toHaveLength(1);
    expect(state.problem).toBeUndefined();
  });

  it("keeps a line that the diagram does not have in the next write", async () => {
    const { move, open, session, state } = setup();
    await open();
    const result = session.writeSource(id, text, `${text}  %% note\n`);
    await settle();
    await session.receiveWriteResult(toWritten("r2"));
    await result;
    move(40);

    expect(state.writes.at(-1)).toMatchObject({ baseRevision: "r2" });
    expect(state.writes.at(-1)?.text).toContain("%% note");
  });

  it("does not write a text that cannot be read", async () => {
    const { open, session, state } = setup();
    await open();
    await expect(session.writeSource(id, text, "!")).resolves.toStrictEqual({
      kind: "invalid",
      message: "読めません",
    });
    expect(state.writes).toStrictEqual([]);
  });

  it("repairs a file that cannot be read", async () => {
    const { ids, open, session, state } = setup();
    await open();
    await session.receiveFile(toFile("r2", "!"));
    expect(state.problem?.kind).toBe("invalid");
    const result = session.writeSource(id, "!", "A");
    await settle();
    await session.receiveWriteResult(toWritten("r3"));

    await expect(result).resolves.toStrictEqual({ kind: "written" });
    expect(state.problem).toBeUndefined();
    expect(ids()).toStrictEqual(["A"]);
  });

  it("does not overwrite a file that changed somewhere else", async () => {
    const { ids, open, session, state } = setup();
    await open();
    await session.receiveFile(toFile("r2", "A"));
    await expect(session.writeSource(id, text, "B")).resolves.toStrictEqual({ kind: "changed" });
    expect(state.writes).toStrictEqual([]);

    // サーバーが先に気づいたときも、同じになる。
    const result = session.writeSource(id, "A", "B");
    await settle();
    await session.receiveWriteResult({ file: toFile("r3", "A,D"), kind: "conflict", name });
    await expect(result).resolves.toStrictEqual({ kind: "changed" });
    expect(ids()).toStrictEqual(["A", "D"]);
  });

  it("asks which one to use when the diagram was edited while waiting", async () => {
    const { move, open, session, state } = setup();
    await open();
    const result = session.writeSource(id, text, "A,B,C");
    await settle();
    move(40);
    await session.receiveWriteResult(toWritten("r2"));

    await expect(result).resolves.toStrictEqual({ kind: "written" });
    expect(state.problem?.kind).toBe("conflict");
    expect(state.writes).toHaveLength(1);
  });

  it("stops waiting when the connection is lost", async () => {
    const { open, session } = setup();
    await open();
    const result = session.writeSource(id, text, "A");
    await settle();
    session.disconnect();
    await expect(result).resolves.toStrictEqual({ kind: "busy" });
    await expect(session.writeSource(id, text, "A")).resolves.toStrictEqual({ kind: "busy" });
  });
});
