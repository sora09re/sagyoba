import { expect, it } from "vite-plus/test";
import { FileLayoutSchema } from "#shared/folders.ts";
import type { StudioFileSummary } from "../../../../entities/flowchart";
import { toFileTree } from "./file-tree";

const toSummary = (name: string): StudioFileSummary => ({
  id: `file:dir:${name}`,
  title: name,
  kind: "note",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

it("puts files into nested folders, keeping the order of the files", () => {
  const layout = FileLayoutSchema.parse({
    folders: [
      { isEmpty: false, path: "b10" },
      { isEmpty: false, path: "b2" },
      { isEmpty: true, path: "b2/c" },
    ],
    places: [{ folder: "b2", name: "y.md" }, { folder: "b2", name: "x.md" }, { name: "z.md" }],
    repeated: [],
  });
  const tree = toFileTree(
    ["y.md", "z.md", "x.md", "new.md"].map((name) => toSummary(name)),
    layout,
  );
  expect(tree.files.map(({ title }) => title)).toEqual(["z.md", "new.md"]);
  expect(tree.folders).toMatchObject([
    { files: [{ title: "y.md" }, { title: "x.md" }], folders: [{ name: "c" }], name: "b2" },
    { files: [], name: "b10" },
  ]);
});

it("lists every file when the folders are not known yet", () => {
  const layout = undefined;
  expect(toFileTree([toSummary("a.md")], layout)).toMatchObject({
    files: [{ title: "a.md" }],
    folders: [],
  });
});
