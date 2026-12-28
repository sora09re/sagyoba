import { describe, expect, it } from "vite-plus/test";
import { ImageContentSchema, ImageNameSchema } from "#shared/values.ts";
import { toPdf, toPreviewText } from "./file-preview";

const csv = ImageNameSchema.parse("a.csv");
const toContent = (bytes: readonly number[]) =>
  ImageContentSchema.parse(btoa(String.fromCodePoint(...bytes)));

describe("the text of an attached file", () => {
  it("reads UTF-8, and Shift_JIS when it is not UTF-8", () => {
    expect(toPreviewText(csv, toContent([0xe3, 0x81, 0x82]))?.text).toBe("あ");
    expect(toPreviewText(csv, toContent([0x82, 0xa0]))?.text).toBe("あ");
  });

  it("cuts a long text, and has no text for a PDF", () => {
    const long = ImageContentSchema.parse(btoa("a".repeat(100_001)));
    expect(toPreviewText(csv, long)).toStrictEqual({ isCut: true, text: "a".repeat(100_000) });
    expect(toPreviewText(ImageNameSchema.parse("a.pdf"), long)).toBeUndefined();
  });

  it("is always a PDF for the browser, also when it holds HTML", async () => {
    const pdf = toPdf(ImageContentSchema.parse(btoa("<script></script>")));
    expect(pdf.type).toBe("application/pdf");
    await expect(pdf.text()).resolves.toBe("<script></script>");
  });
});
