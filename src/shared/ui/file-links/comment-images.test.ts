import { describe, expect, it } from "vite-plus/test";
import { ImageNameSchema } from "#shared/values.ts";
import { toShortText, toTextWithImages } from "./comment-images";

const image = { label: "画面 [1]\n.png", name: ImageNameSchema.parse("a-1.png") };

describe("images in the text of a comment", () => {
  it("puts the images after the text, and works without text", () => {
    const link = "![画面 1 .png](.sagyoba/images/a-1.png)";
    expect(toTextWithImages("見て", [image, image])).toBe(`見て\n\n${link}\n\n${link}`);
    expect(toTextWithImages("", [image])).toBe(link);
    expect(toTextWithImages("見て", [])).toBe("見て");
  });

  it("adds another kind of file as a link, and shows its name in a short text", () => {
    const file = { label: "売上.csv", name: ImageNameSchema.parse("b-1.csv") };
    const text = toTextWithImages("見て", [file]);
    expect(text).toBe("見て\n\n[売上.csv](.sagyoba/images/b-1.csv)");
    expect(toShortText(text)).toBe("見て\n\n（ファイル：売上.csv）");
  });

  it("shows only that there is an image in a short text", () => {
    expect(toShortText(toTextWithImages("見て", [image]))).toBe("見て\n\n（画像）");
    expect(toShortText("![図](https://example.com/a.png)")).toBe(
      "![図](https://example.com/a.png)",
    );
  });
});
