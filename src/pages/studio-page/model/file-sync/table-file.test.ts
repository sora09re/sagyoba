import { expect, it } from "vite-plus/test";
import { importDiagramFile } from "../../../../features/studio-file";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { toFileExtension, toNewFileName, withIdentity } from "./file-identity";

it("reads a tsv file as a table named after the file", async () => {
  const name = SyncedFileNameSchema.parse("読書リスト.tsv");
  const table = withIdentity(
    await importDiagramFile("題名\n本\n", name),
    undefined,
    "file:dir:読書リスト.tsv",
    name,
  );
  expect(table).toMatchObject({ text: "題名\n本\n", title: "読書リスト", type: "table" });
  expect(toNewFileName(table.title, [name], toFileExtension(table))).toBe("読書リスト-2.tsv");
});
