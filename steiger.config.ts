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
    // 画面が1つだけなので、分けた機能を使う slice も1つになる。
    files: ["./src/entities/**", "./src/features/comments/**"],
    rules: {
      "fsd/insignificant-slice": "off",
    },
  },
]);
