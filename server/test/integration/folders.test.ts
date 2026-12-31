import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { SubfolderSchema } from "#shared/folders.ts";
import { forEachInOrder } from "#shared/in-order.ts";
import { FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";
import { createWatchTree } from "../../src/modules/sync/infrastructure/watch-tree.ts";

let directory = "";

const name = SyncedFileNameSchema.parse("a.md");

const work = SubfolderSchema.parse("仕事");

const year = SubfolderSchema.parse("仕事/2026");

const text = FileTextSchema.parse("text");

const at = (...names: readonly string[]) => path.join(directory, ...names);

const open = () => createWorkspace(directory, () => {}).files;

const makeDirectory = async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "folders-"));
};

const removeDirectory = async () => {
  await rm(directory, { force: true, recursive: true });
};

describe("files in folders", () => {
  beforeEach(makeDirectory);

  afterEach(removeDirectory);

  it("moves a file and keeps editing it where it is", async () => {
    const files = open();
    await files.write({ name, text });
    await files.changeFolder({ action: "create", folder: work });
    await files.changeFolder({ action: "create", folder: year });
    await files.changeFolder({ action: "move-file", folder: year, name });
    const moved = await files.read(name);
    expect(moved?.text).toBe("text");
    await files.write({
      baseRevision: moved?.revision,
      name,
      text: FileTextSchema.parse("edited"),
    });
    await expect(readFile(at("仕事/2026/a.md"), "utf-8")).resolves.toBe("edited");
    await expect(readdir(directory)).resolves.not.toContain("a.md");
    await expect(files.readLayout()).resolves.toStrictEqual({
      folders: [
        { isEmpty: false, path: "仕事" },
        { isEmpty: false, path: "仕事/2026" },
      ],
      places: [{ folder: "仕事/2026", name: "a.md" }],
      repeated: [],
    });
  });

  it("finds a file that something else moved", async () => {
    const files = open();
    await files.write({ name, text });
    await mkdir(at("仕事"));
    await rename(at("a.md"), at("仕事/a.md"));
    await expect(files.read(name)).resolves.toMatchObject({ text: "text" });
    await files.moveToTrash(name);
    await expect(readdir(at("仕事"))).resolves.toStrictEqual([]);
  });

  it("creates a file in the given folder, or outside when the folder is gone", async () => {
    const files = open();
    await mkdir(at("仕事"));
    await files.write({ folder: work, name, text });
    await expect(readdir(at("仕事"))).resolves.toStrictEqual(["a.md"]);
    await files.write({ folder: year, name: SyncedFileNameSchema.parse("b.md"), text });
    await expect(readFile(at("b.md"), "utf-8")).resolves.toBe("text");
  });

  it("keeps using the first file when another folder gets the same name", async () => {
    const files = open();
    await mkdir(at("b"));
    await writeFile(at("b/a.md"), "first");
    await files.readLayout();
    await writeFile(at("A.md"), "second");
    await expect(files.read(name)).resolves.toMatchObject({ text: "first" });
    await expect(files.readLayout()).resolves.toMatchObject({
      places: [{ folder: "b", name: "a.md" }],
      repeated: [{ name: "A.md" }],
    });
    await expect(files.write({ name, text })).resolves.toMatchObject({ kind: "conflict" });
  });

  it("does not follow links, and skips hidden folders, packages, and other repositories", async () => {
    const outside = await mkdtemp(path.join(os.tmpdir(), "folders-outside-"));
    await writeFile(path.join(outside, "secret.md"), "secret");
    await symlink(outside, at("link"));
    await forEachInOrder([".hidden", "node_modules", "repository/.git"], async (folder) => {
      await mkdir(at(folder), { recursive: true });
    });
    await writeFile(at("repository/readme.md"), "other");
    const files = open();
    await expect(files.readLayout()).resolves.toStrictEqual({
      folders: [],
      places: [],
      repeated: [],
    });
    const link = SubfolderSchema.parse("link");
    await files.write({ folder: link, name, text });
    await expect(files.changeFolder({ action: "move-file", folder: link, name })).rejects.toThrow(
      "link",
    );
    await expect(readdir(outside)).resolves.toStrictEqual(["secret.md"]);
    await rm(outside, { recursive: true });
  });
});

describe("changing folders", () => {
  beforeEach(makeDirectory);

  afterEach(removeDirectory);

  it.each(["../a", "/a", ".a", "a/../b", "a//b", "a/", "node_modules", "", " a", "a\\b"])(
    "refuses the folder %j",
    (folder) => {
      expect(SubfolderSchema.safeParse(folder).success).toBeFalsy();
    },
  );

  it("renames and moves folders with everything inside", async () => {
    const files = open();
    await mkdir(at("仕事/2026"), { recursive: true });
    await mkdir(at("other"));
    await writeFile(at("仕事/2026/a.md"), "text");
    const other = SubfolderSchema.parse("other");
    const to = SubfolderSchema.parse("other/work");
    await files.changeFolder({ action: "move-folder", from: work, to });
    await expect(readFile(at("other/work/2026/a.md"), "utf-8")).resolves.toBe("text");
    await expect(
      files.changeFolder({
        action: "move-folder",
        from: other,
        to: SubfolderSchema.parse("other/work/x"),
      }),
    ).rejects.toThrow(/./u);
    await mkdir(at("仕事"));
    await expect(
      files.changeFolder({ action: "move-folder", from: other, to: work }),
    ).rejects.toThrow(/./u);
  });

  it("does not overwrite a file, and removes only empty folders", async () => {
    const files = open();
    await mkdir(at("仕事"));
    await writeFile(at("a.md"), "outside");
    await writeFile(at("仕事/a.md"), "inside");
    await expect(files.changeFolder({ action: "move-file", folder: work, name })).rejects.toThrow(
      /./u,
    );
    await expect(readFile(at("仕事/a.md"), "utf-8")).resolves.toBe("inside");
    await expect(files.changeFolder({ action: "remove", folder: work })).rejects.toThrow(/./u);
    await rm(at("仕事/a.md"));
    await writeFile(at("仕事/.DS_Store"), "");
    await files.changeFolder({ action: "remove", folder: work });
    await expect(stat(at("仕事"))).rejects.toThrow("ENOENT");
  });

  it("notices changes in folders that were made later", async () => {
    const files = open();
    const onChange = vi.fn<(changed: unknown) => Promise<void>>().mockResolvedValue();
    const stop = createWatchTree(directory, async () => {
      const { folders } = await files.readLayout();
      return folders.map((folder) => folder.path);
    })(onChange, () => {});
    await mkdir(at("仕事"));
    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledWith("仕事");
    }, 5000);
    await writeFile(at("仕事/a.md"), "text");
    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledWith("a.md");
    }, 5000);
    stop();
  });
});
