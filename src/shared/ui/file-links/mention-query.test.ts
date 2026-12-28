import { expect, it } from "vite-plus/test";
import { toMentionQuery } from "./mention-query";

it.each([
  ["直して @Ha", "Ha"],
  ["お願い@", ""],
  ["@Haru ", undefined],
  ["mail@ha", undefined],
])("reads the name being written in %s", (text, expected) => {
  expect(toMentionQuery(text)).toBe(expected);
});
