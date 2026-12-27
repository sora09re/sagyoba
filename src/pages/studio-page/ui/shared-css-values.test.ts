import { expect, test } from "vite-plus/test";
import { toErEntitySize } from "../../../entities/flowchart";
import {
  findSources,
  readDeclaration,
  readMaxWidthQueries,
  readSource,
} from "../../../shared/lib/css-source";
import { limitMenuWidth } from "../model/studio-tools/menu-width";
import { limitPaneWidth } from "../model/studio-tools/pane-share";
import { overlayQuery } from "../model/studio-tools/use-panel-layout";
import { defaultCardWidth, limitCardWidth } from "./comments/card-width";
import { lineHeight } from "./diff-document/diff-chunk";
import { filesPanelSlideMilliseconds } from "./studio-shell";

const wide = 10_000;

test.for([
  {
    expected: `min(var(--menu-width), ${(limitMenuWidth(wide, 1000) / 1000) * 100}vw)`,
    file: "studio-page.css",
    property: "--diagrams-width",
    selector: ".app-layout",
  },
  {
    expected: `--diagrams-space ${filesPanelSlideMilliseconds}ms var(--app-ease-out)`,
    file: "studio-page.css",
    property: "transition",
    selector: ".app-layout",
  },
  {
    expected: `min(${limitPaneWidth(0, wide)}px, ${limitPaneWidth(0, 100)}%)`,
    file: "split-panes.css",
    property: "--pane-min",
    selector: '.canvas-panes[data-split="true"]',
  },
  {
    expected: `min(var(--comment-card-width, ${defaultCardWidth}px), max(${defaultCardWidth}px, calc(100% - ${1000 - limitCardWidth(wide, 1000)}px)), calc(100% - 16px))`,
    file: "comment-card-resize.css",
    property: "width",
    selector: ".comment-surface .comment-card",
  },
  {
    expected: `${lineHeight}px`,
    file: "diff-document.css",
    property: "line-height",
    selector: ".diff-chunk",
  },
  {
    expected: `${toErEntitySize({ attributes: [] }).width}px`,
    file: "studio-page.css",
    property: "width",
    selector: ".er-entity-node",
  },
  {
    expected: readDeclaration("note.css", ".note-commented", "background"),
    file: "chat-note.css",
    property: "background-color",
    selector: ".chat-note ::highlight(commented)",
  },
])("$file の $selector の $property は、コードと同じ値にする", (value) => {
  expect(readDeclaration(value.file, value.selector, value.property)).toBe(value.expected);
});

test("メニューを重ねて出す幅は、CSS とコードで同じにする", () => {
  expect(readMaxWidthQueries("studio-page.css", '.app-layout[data-diagrams="true"]')).toEqual([
    overlayQuery,
  ]);
});

test("ほかのファイルと値をそろえる約束は、コメントではなくこのテストに書く", () => {
  expect(findPromiseComments()).toEqual([]);
});

function findPromiseComments(): readonly string[] {
  const promise =
    /(?:\/\*|\/\/|^\s*\*).*[\w-]\.(?:css|tsx?)\b.*(?:そろえる|合わせる|同じ色|同じ値)/u;
  return findSources("**/*.{css,ts,tsx}").flatMap((file) =>
    readSource(file)
      .split("\n")
      .flatMap((line, index) => (promise.test(line) ? `${file}:${index + 1}` : [])),
  );
}
