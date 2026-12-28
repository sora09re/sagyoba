import { expect, it } from "vite-plus/test";
import { DelayedCommentSchema } from "#shared/delayed-comments.ts";
import { isSamePlace } from "./delayed-place";

const toPlace = (place: unknown) =>
  DelayedCommentSchema.parse({
    id: "c-1",
    name: "a.mmd",
    place,
    sendAt: "2026-12-22T00:00:00Z",
    text: "見て",
  }).place;

it("finds the comments for the same conversation, box or link", () => {
  const link = toPlace({ kind: "start", on: { from: "a", label: "呼ぶ", to: "b" } });
  const reply = toPlace({ kind: "reply", thread: "c-0" });
  expect(
    isSamePlace(link, toPlace({ kind: "start", on: { to: "b", label: "呼ぶ", from: "a" } })),
  ).toBe(true);
  expect(isSamePlace(link, toPlace({ kind: "start", on: "a" }))).toBe(false);
  expect(isSamePlace(reply, toPlace({ kind: "reply", thread: "c-0" }))).toBe(true);
  expect(isSamePlace(reply, link)).toBe(false);
  expect(isSamePlace(toPlace({ kind: "start" }), toPlace({ kind: "start" }))).toBe(true);
});
