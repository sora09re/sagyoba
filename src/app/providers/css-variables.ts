import type { CSSVariablesResolver } from "@mantine/core";

/** 説明文の灰色と、薄い緑のボタンの文字も、背景の上で読める濃さにする。 */
export const resolveCssVariables: CSSVariablesResolver = () => ({
  dark: { "--mantine-color-dimmed": "#a6b3c4" },
  light: { "--mantine-color-dimmed": "#667085", "--mantine-color-teal-light-color": "#0b5f47" },
  variables: {},
});
