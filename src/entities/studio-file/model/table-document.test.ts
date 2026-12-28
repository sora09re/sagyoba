import { expect, it } from "vite-plus/test";
import { editTableDocument, importTableDocument } from "./table-document";

it("keeps the line breaks of the file", () => {
  const document = importTableDocument("a\tb\r\nx\t1\r\n");
  expect(editTableDocument(document, (text) => text.replace("1\n", "2\n")).text).toBe(
    "a\tb\r\nx\t2\r\n",
  );
  expect(editTableDocument(document, (same) => same)).toBe(document);
});
