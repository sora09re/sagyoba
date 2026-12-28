import { describe, expect, it } from "vite-plus/test";
import { AnswersSchema, type SyncedAnswers } from "#shared/sync-protocol.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { createAnswerStore } from "./answer-store";

const name = SyncedFileNameSchema.parse("page.html");
const toAnswers = (answers: unknown): SyncedAnswers => ({
  answers: AnswersSchema.parse(answers),
  name,
});

function setup() {
  const state = { isConnected: true, sent: [] as SyncedAnswers[] };
  const store = createAnswerStore((answers) => {
    if (state.isConnected) state.sent.push(answers);
    return state.isConnected;
  });
  return { state, store };
}

describe("answers in an HTML page", () => {
  it("sends only the change and keeps the other answers", () => {
    const { state, store } = setup();
    store.receiveAll([toAnswers({ a: true, b: "x" })]);
    store.write(toAnswers({ b: "y" }));
    expect(state.sent).toEqual([toAnswers({ b: "y" })]);
    expect(store.read(name)).toEqual({ a: true, b: "y" });
  });

  it("sends the answers made while disconnected after reconnecting", () => {
    const { state, store } = setup();
    state.isConnected = false;
    store.write(toAnswers({ a: true }));
    store.write(toAnswers({ b: "x" }));
    expect(store.read(name)).toEqual({ a: true, b: "x" });

    state.isConnected = true;
    store.receiveAll([toAnswers({ a: false, c: "kept" })]);
    expect(state.sent).toEqual([toAnswers({ a: true, b: "x" })]);
    expect(store.read(name)).toEqual({ a: true, b: "x", c: "kept" });
    store.receiveAll([]);
    expect(state.sent).toHaveLength(1);
  });

  it("keeps a sent answer when the value before it arrives late", () => {
    const { store } = setup();
    store.write(toAnswers({ a: "first" }));
    store.write(toAnswers({ a: "second" }));
    store.receive(toAnswers({ a: "first", b: "x" }));
    expect(store.read(name)).toEqual({ a: "second", b: "x" });
    store.receive(toAnswers({ b: "x" }));
    expect(store.read(name)).toEqual({ a: "second", b: "x" });

    store.receive(toAnswers({ a: "second" }));
    store.receive(toAnswers({ a: "first" }));
    expect(store.read(name)).toEqual({ a: "first" });
  });

  it("keeps an answer changed back while the change in between arrives late", () => {
    const { store } = setup();
    store.receiveAll([toAnswers({ a: ["x"] })]);
    store.write(toAnswers({ a: ["y"] }));
    store.write(toAnswers({ a: ["x"] }));
    store.receive(toAnswers({ a: ["y"] }));
    expect(store.read(name)).toEqual({ a: ["x"] });
  });

  it("follows a value given somewhere else, and forgets a deleted file", () => {
    const { store } = setup();
    store.write(toAnswers({ a: "mine" }));
    store.receive(toAnswers({ a: "other" }));
    expect(store.read(name)).toEqual({ a: "other" });
    store.write(toAnswers({ a: "mine" }));
    store.forget(name);
    expect(store.read(name)).toEqual({});
    store.receive(toAnswers({ a: "other" }));
    expect(store.read(name)).toEqual({ a: "other" });
  });
});
