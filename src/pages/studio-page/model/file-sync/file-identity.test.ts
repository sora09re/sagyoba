import { expect, it } from "vite-plus/test";
import { importDiagramFile } from "../../../../entities/studio-file";
import { toFileExtension, toFileName, withIdentity } from "./file-identity";

it("shows a diff without a title by its file name", async () => {
  const id = "file:dir:PR-12.diff";
  const diff = await importDiagramFile("diff --git a/x b/x\n", "PR-12.diff");
  expect(toFileName(id)).toBe("PR-12.diff");
  expect(toFileExtension(diff)).toBe("diff");
  expect(withIdentity(diff, undefined, id, "PR-12.diff")).toMatchObject({
    id,
    title: "PR-12",
    type: "diff",
  });
});
