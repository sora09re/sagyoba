import { createTheme, MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";
import { resolveCssVariables } from "./css-variables";

const theme = createTheme({
  defaultRadius: "sm",
  fontFamily:
    "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
  headings: {
    fontFamily: "inherit",
    fontWeight: "700",
  },
  primaryColor: "teal",
  // 白い文字が読める濃さ（コントラスト比 4.5 以上）にする。
  primaryShade: 9,
  respectReducedMotion: true,
});

type UiProviderProps = {
  readonly children: ReactNode;
};

export function UiProvider({ children }: UiProviderProps) {
  return (
    <MantineProvider
      cssVariablesResolver={resolveCssVariables}
      defaultColorScheme="auto"
      theme={theme}
    >
      {children}
    </MantineProvider>
  );
}
