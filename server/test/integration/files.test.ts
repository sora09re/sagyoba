import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  truncate,
  utimes,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { forEachInOrder } from "#shared/in-order.ts";
import { parseFileSyncClientMessage } from "#shared/sync-protocol.ts";
import { FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";

let directory = "";

const name = SyncedFileNameSchema.parse("a.mmd");

const one = FileTextSchema.parse("one");

const two = FileTextSchema.parse("two");

const createFileStore = () => createWorkspace(directory, () => {}).files;

describe("files", () => {
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "file-store-"));
  });

  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it("writes only when the base revision still matches the file", async () => {
    const store = createFileStore();
    await expect(store.write({ name, text: one })).resolves.toMatchObject({
      kind: "written",
    });
    const created = await store.read(name);
    await expect(store.write({ name, text: two })).resolves.toMatchObject({
      kind: "conflict",
    });
    await writeFile(path.join(directory, "a.mmd"), "edited elsewhere");
    await expect(
      store.write({ baseRevision: created?.revision, name, text: two }),
    ).resolves.toMatchObject({ file: { text: "edited elsewhere" }, kind: "conflict" });
    await expect(readFile(path.join(directory, "a.mmd"), "utf-8")).resolves.toBe(
      "edited elsewhere",
    );
  });

  it.each(["../a.mmd", "a/b.mmd", ".hidden.mmd", "a.txt"])("refuses the name %s", (other) => {
    const write = { data: { name: other, text: "x" }, type: "write" };
    expect(parseFileSyncClientMessage(JSON.stringify(write))).toBeUndefined();
  });

  it("tells when a file was last written", async () => {
    await writeFile(path.join(directory, name), "one");
    await utimes(path.join(directory, name), 0, 0);
    const files = await createFileStore().list();
    expect(files).toMatchObject([{ writtenAt: "1970-01-01T00:00:00.000Z" }]);
  });

  it("does not follow symbolic links", async () => {
    const store = createFileStore();
    const outside = path.join(directory, "secret.txt");
    await writeFile(outside, "secret");
    await symlink(outside, path.join(directory, "link.mmd"));
    await expect(store.list()).resolves.toStrictEqual([]);
  });

  it("keeps a private file private after an edit", async () => {
    const store = createFileStore();
    const target = path.join(directory, "a.mmd");
    await writeFile(target, "one");
    await chmod(target, 0o600);
    const before = await store.read(name);
    await store.write({ baseRevision: before?.revision, name, text: two });
    await expect(readFile(target, "utf-8")).resolves.toBe("two");
    const { mode } = await stat(target);
    expect(mode % 0o1000).toBe(0o600);
  });

  it("leaves out a file that is too large, without overwriting it", async () => {
    const warn = vi.spyOn(console, "error").mockReturnValue();
    const { answers, comments, files } = createWorkspace(directory, () => {});
    await mkdir(path.join(directory, ".sagyoba/comments"), { recursive: true });
    await mkdir(path.join(directory, ".sagyoba/answers"));
    const large = ["a.mmd", ".sagyoba/comments/a.mmd.jsonl", ".sagyoba/answers/a.html.json"];
    await forEachInOrder(large, async (file) => {
      await writeFile(path.join(directory, file), "");
      await truncate(path.join(directory, file), 16 * 1024 * 1024 + 1);
    });
    await writeFile(path.join(directory, "b.mmd"), "two");
    const listed = await Promise.all([files.list(), comments.list(), answers.list()]);
    expect(listed).toMatchObject([[{ name: "b.mmd" }], [], []]);
    await files.list();
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
    await expect(files.write({ name, text: one })).resolves.toMatchObject({ kind: "failed" });
    const { size } = await stat(path.join(directory, "a.mmd"));
    expect(size).toBeGreaterThan(one.length);
  });

  it("moves deleted files to the trash directory", async () => {
    const store = createFileStore();
    await store.write({ name, text: one });
    await store.moveToTrash(name);
    await expect(store.list()).resolves.toStrictEqual([]);
    await expect(readdir(path.join(directory, ".sagyoba/trash"))).resolves.toHaveLength(1);
  });
});
