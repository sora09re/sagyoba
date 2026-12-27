import { DEFAULT_THEME } from "@mantine/core";
import { expect, test } from "vite-plus/test";
import { readDeclaration } from "../../shared/lib/css-source";
import { resolveCssVariables } from "./css-variables";

const { dark, light } = resolveCssVariables(DEFAULT_THEME);

test.for([
  { color: light["--mantine-color-dimmed"], selector: ".app-shell" },
  {
    color: dark["--mantine-color-dimmed"],
    selector: '[data-mantine-color-scheme="dark"] .app-shell',
  },
])("$selector の説明文の灰色は、Mantine の部品と同じ色にする", ({ color, selector }) => {
  expect(readDeclaration("studio-page.css", selector, "--app-text-muted")).toBe(color);
});
