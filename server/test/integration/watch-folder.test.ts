import type { PathLike } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createWatchFolder } from "../../src/modules/sync/infrastructure/watch-folder.ts";

vi.mock(import("node:fs"), async (importOriginal) => {
  const actual = await importOriginal();
  const watchWithoutReporting = (target: PathLike) => actual.watch(target);
  return { ...actual, watch: watchWithoutReporting };
});

let directory = "";

const at = (...names: readonly string[]) => path.join(directory, ...names);

const start = (target: string) => {
  const onChange = vi.fn<(changed: unknown) => Promise<void>>().mockResolvedValue();
  const onError = vi.fn<(error: unknown) => void>();
  return { onChange, onError, stop: createWatchFolder(target)(onChange, onError) };
};

const waitForChanges = async (
  { onChange }: Pick<ReturnType<typeof start>, "onChange">,
  names: readonly string[],
) => {
  await vi.waitFor(() => {
    expect(onChange.mock.calls.flat()).toStrictEqual(names);
  }, 3000);
};

describe("watching a folder when the system does not report changes", () => {
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "watch-folder-"));
    await mkdir(at("other"));
    await writeFile(at("kept.md"), "text");
  });

  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it("finds each change once whenever any folder starts or stops being watched", async () => {
    const watched = start(directory);
    await writeFile(at("a.md"), "text");
    await waitForChanges(watched, ["a.md"]);

    await writeFile(at("a.md"), "edited");
    const other = start(at("other"));
    await waitForChanges(watched, ["a.md", "a.md"]);

    await rm(at("a.md"));
    other.stop();
    await waitForChanges(watched, ["a.md", "a.md", "a.md"]);

    watched.stop();
    expect(watched.onError).not.toHaveBeenCalled();
    expect(other.onChange).not.toHaveBeenCalled();
  });

  it("reports the files of a watched folder that was removed", async () => {
    await writeFile(at("other/a.md"), "text");
    const other = start(at("other"));
    await rm(at("other"), { recursive: true });
    await waitForChanges(other, ["a.md"]);
    other.stop();
    expect(other.onError).not.toHaveBeenCalled();
  });
});
