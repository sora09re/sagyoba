import { defineConfig, lazyPlugins } from "vite-plus";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import path from "node:path";
import { appendLicenses, licenseFileName } from "./scripts/append-licenses.ts";

/**
 * HTML に埋め込む図（src/app/atlas-canvas.tsx）を、dist-embed/atlas-canvas.js の1ファイルにする。
 * CSS は JS の中に文字列として入れ、図ごとの Shadow DOM に入れる。
 * 動的 import（Mermaid の図の種類ごとの読み込み）も同じファイルに入るので、file:// で開いた HTML でも動く。
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  build: {
    emptyOutDir: true,
    lib: {
      entry: "src/app/atlas-canvas.tsx",
      fileName: () => "atlas-canvas.js",
      formats: ["iife"],
      name: "AtlasCanvas",
    },
    // 同梱したライブラリの名前、版、ライセンスの本文を1つのファイルにまとめる。JS と一緒に配る。
    license: { fileName: licenseFileName },
    outDir: "dist-embed",
  },
  publicDir: false,
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  plugins: lazyPlugins(() => [
    react(),
    babel({
      presets: [reactCompilerPreset()],
    }),
    {
      // 埋め込む図は、今までどおり日本語で出す。使わない英語は入れない。
      name: "drop-english",
      enforce: "pre",
      load(id) {
        return id.endsWith("/i18n/en.json") ? "{}" : undefined;
      },
    },
    {
      // 埋め込み用の図は、このアプリの外（公開の HTML）で配るので、アプリの名前を JS に残さない。
      // 残るのは、使わない IndexedDB の名前と、C4 のモードの印（%% <アプリ名>-mode:）の2つ。
      // 印が読めなくなっても、モードは classDef から推し量るので、design-atlas の図は同じに描ける。
      name: "drop-app-name",
      renderChunk(code) {
        return code.replaceAll(/mermaid-studio|sagyoba/gu, "atlas-canvas");
      },
    },
    appendLicenses("mermaid-prebundled.md"),
    {
      // キャンバスが読み込む React Flow の CSS は、Shadow DOM に入れる文字列とは別に CSS のファイルとしても出る。使わないので出さない。
      name: "drop-extracted-css",
      enforce: "post",
      generateBundle(_, bundle) {
        for (const fileName of Object.keys(bundle)) {
          if (fileName.endsWith(".css")) delete bundle[fileName];
        }
      },
    },
  ]),
});
