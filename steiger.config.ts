import fsd from "@feature-sliced/steiger-plugin";
import { defineConfig } from "steiger";

export default defineConfig([
  ...fsd.configs.recommended,
  {
    ignores: ["**/*.test.ts", "**/*.test.tsx", "**/*-browser.tsx"],
  },
  {
    files: ["./src/entities/**", "./src/features/**"],
    rules: {
      "fsd/insignificant-slice": "off",
    },
  },
]);
