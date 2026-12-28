import { describe, expect, it } from "vite-plus/test";
import { importHtmlDocument, renameHtmlDocument } from "./html-document";

describe("importHtmlDocument", () => {
  it.each([
    ["<title>A &amp; B</title>", "A & B"],
    ["<TITLE lang='ja'>\n 注文の\n 説明 </TITLE>", "注文の 説明"],
    ["<title> </title>", "インポートしたHTML"],
    ["<h1>見出しだけ</h1>", "インポートしたHTML"],
  ])("reads the title of %j", (text, title) => {
    expect(importHtmlDocument(text)).toMatchObject({ text, title, type: "html" });
  });
});

describe("renameHtmlDocument", () => {
  it.each([
    ["<TITLE lang='ja'>前</TITLE><p>前</p>", "<TITLE lang='ja'>$&amp; &lt;b&gt;</title><p>前</p>"],
    [
      "<!doctype html><head><p>a</p>",
      "<!doctype html><head><title>$&amp; &lt;b&gt;</title><p>a</p>",
    ],
    [
      "<!doctype html><header>a</header>",
      "<!doctype html><title>$&amp; &lt;b&gt;</title><header>a</header>",
    ],
    ["<p>a</p>", "<title>$&amp; &lt;b&gt;</title><p>a</p>"],
  ])("writes the title into %j", (text, renamed) => {
    const document = renameHtmlDocument(importHtmlDocument(text), "$& <b>");
    expect(document).toMatchObject({ text: renamed, title: "$& <b>" });
    expect(importHtmlDocument(renamed).title).toBe("$& <b>");
  });
});
