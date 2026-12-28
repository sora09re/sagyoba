import { expect, it } from "vite-plus/test";
import { CommentLinesSchema, SyncedFileNameSchema, WrittenAtSchema } from "#shared/values.ts";
import { findWorkingAis } from "./working-ais";

const name = SyncedFileNameSchema.parse("order.mmd");
const ask = (id: string) => `{"by":"user","id":"${id}","text":"直して"}\n`;
const take = (id: string, ai: string) =>
  `{"at":"2026-01-01T00:00:00Z","by":"ai","name":"${ai}","read":"${id}"}\n`;

const find = (text: string, now = "2026-01-01T00:05:00Z") =>
  findWorkingAis(new Map([[name, CommentLinesSchema.parse(text)]]), WrittenAtSchema.parse(now)).get(
    name,
  );

it("names each AI that is working on a file once", () => {
  const log = ask("a") + ask("b") + ask("c") + take("a", "Aoi") + take("b", "Aoi");
  expect(find(log)).toStrictEqual(["Aoi"]);
  expect(find(log + take("c", "Midori"))).toStrictEqual(["Aoi", "Midori"]);
});

it("leaves out a file after the reply, when resolved, and before AI takes it", () => {
  const log = ask("a") + take("a", "Aoi");
  expect(find(ask("a"))).toBeUndefined();
  expect(find(`${log}{"by":"ai","name":"Aoi","reply":"a","text":"直しました"}\n`)).toBeUndefined();
  expect(find(`${log}{"by":"user","resolve":"a"}\n`)).toBeUndefined();
});

it("leaves out AI that stopped without a reply", () => {
  expect(find(ask("a") + take("a", "Aoi"), "2026-01-01T00:11:00Z")).toBeUndefined();
});
