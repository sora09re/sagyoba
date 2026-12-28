import fsd from "@feature-sliced/steiger-plugin";
import { defineConfig } from "steiger";

export default defineConfig([
  ...fsd.configs.recommended,
  {
    ignores: ["**/*.test.ts", "**/*.test.tsx", "**/*-browser.tsx"],
  },
  {
    rules: {
      "fsd/import-locality": "error",
    },
  },
  {
    files: ["./src/entities/**"],
    rules: {
      "fsd/insignificant-slice": "off",
    },
  },
]);
