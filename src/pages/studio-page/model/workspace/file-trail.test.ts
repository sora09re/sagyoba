import { expect, it } from "vite-plus/test";
import { addToTrail, emptyFileTrail, findInTrail } from "./file-trail";

const open = (...ids: readonly string[]) =>
  ids.reduce((trail, id) => addToTrail(trail, id), emptyFileTrail);
const canOpenAll = () => true;

it("goes back and forward in the order the files were opened", () => {
  const trail = open("a", "b", "c");
  expect(findInTrail(trail, -1, canOpenAll)).toBe(1);
  expect(findInTrail(trail, 1, canOpenAll)).toBeUndefined();
  expect(findInTrail({ ...trail, index: 0 }, -1, canOpenAll)).toBeUndefined();
  expect(findInTrail({ ...trail, index: 0 }, 1, canOpenAll)).toBe(1);
});

it("keeps the trail when the current file is opened again", () => {
  const trail = { ...open("a", "b"), index: 0 };
  expect(addToTrail(trail, "a")).toBe(trail);
});

it("forgets the files ahead when another file is opened after going back", () => {
  expect(addToTrail({ ...open("a", "b", "c"), index: 0 }, "d")).toEqual({
    ids: ["a", "d"],
    index: 1,
  });
});

it("skips deleted files, and the current file on the other side of them", () => {
  const trail = open("a", "b", "gone", "b");
  expect(findInTrail(trail, -1, (id) => id !== "gone")).toBe(0);
});

it("remembers only the last 50 files", () => {
  const trail = open(...Array.from({ length: 60 }, (_, index) => `${index}`));
  expect(trail.ids).toHaveLength(50);
  expect(trail.ids[trail.index]).toBe("59");
});
