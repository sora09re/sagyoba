import { defineConfig, lazyPlugins } from "vite-plus";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { existsSync } from "node:fs";
import path from "node:path";
import { appendLicenses, licenseFileName } from "./scripts/append-licenses.ts";
import { fileSyncPlugin } from "./server/src/bootstrap/vite-plugin.ts";

const chromeExecutablePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browserExecutablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
  (existsSync(chromeExecutablePath) ? chromeExecutablePath : undefined);

/**
 * .mmd と .md のファイルを同期するフォルダ。SAGYOBA_DIR で変えられる。
 */
const fileSyncDirectory = path.resolve(
  process.env.SAGYOBA_DIR ?? path.join(import.meta.dirname, "diagrams"),
);

// https://vite.dev/config/
export default defineConfig({
  // 開発サーバーと preview は、この Mac の中からだけ開けるようにする（外のマシンから届かない）。
  server: {
    host: "127.0.0.1",
  },
  preview: {
    host: "127.0.0.1",
  },
  build: {
    chunkSizeWarningLimit: 700,
    // 同梱したライブラリの名前、版、ライセンスの本文。npm で一緒に配る。
    license: { fileName: licenseFileName },
    rolldownOptions: {
      output: {
        // 最初の表示で使うライブラリだけをまとめる。Mermaid とその依存はまとめない
        // （まとめると、図を描くときだけ使う分まで、最初の表示で読み込まれる）。
        codeSplitting: {
          groups: [
            {
              name: "vendor-react",
              priority: 3,
              test: /node_modules[\\/](react|react-dom)[\\/]/u,
            },
            {
              name: "vendor-mantine",
              priority: 2,
              test: /node_modules[\\/]@mantine[\\/]/u,
            },
            {
              name: "vendor-flow",
              priority: 2,
              test: /node_modules[\\/]@xyflow[\\/]/u,
            },
            {
              name: "vendor-editor",
              priority: 2,
              test: /node_modules[\\/](@codemirror|@lezer|@tanstack|@marijn|crelt|style-mod|w3c-keyname)[\\/]/u,
            },
          ],
        },
      },
    },
  },
  staged: {
    "*": "vp check --fix && vp run check:filenames",
    "{server,shared}/**/*.ts": () => "vp run check:server",
  },
  test: {
    // 端末の文は、動かすパソコンの設定によらず日本語で確かめる。
    env: { LC_ALL: "ja_JP.UTF-8" },
    browser: {
      enabled: false,
      headless: true,
      instances: [
        {
          browser: "chromium",
          include: ["src/**/*-browser.tsx"],
          // 左右のパネルを並べて開ける幅。
          viewport: { height: 900, width: 1280 },
        },
      ],
      provider: playwright({
        // 文言は日本語で確かめる。
        contextOptions: { locale: "ja-JP" },
        launchOptions: {
          executablePath: browserExecutablePath,
        },
      }),
    },
  },
  fmt: {
    // 同梱したライブラリのライセンスの本文は、元のまま残す。
    ignorePatterns: ["licenses/**"],
  },
  lint: {
    // サーバーは、server/vite.config.ts の設定で検査する。画面を動かす確認だけは、ここで検査する。
    ignorePatterns: ["server/*.ts", "server/{scripts,src}/**", "server/test/integration/**"],
    plugins: ["react", "typescript", "oxc", "unicorn", "import", "jsx-a11y", "vitest"],
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "error",
      pedantic: "warn",
    },
    rules: {
      complexity: ["error", { max: 8 }],
      eqeqeq: ["error", "always"],
      // 画面の文を出す t は、ほとんどの部品が読み込む。その1つ分を足した数にする。
      "import/max-dependencies": ["warn", { max: 11 }],
      "import/no-unassigned-import": "off",
      "max-depth": ["error", 3],
      "max-lines-per-function": [
        "error",
        {
          max: 80,
          skipBlankLines: true,
          skipComments: true,
        },
      ],
      "no-console": ["error", { allow: ["error", "warn"] }],
      "no-else-return": "error",
      "no-nested-ternary": "error",
      "no-param-reassign": "error",
      "no-warning-comments": ["warn", { terms: ["todo", "fixme"], location: "start" }],
      "prefer-const": ["error", { destructuring: "all" }],
      "react/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],
      "react/react-in-jsx-scope": "off",
      "react/rules-of-hooks": "error",
      "typescript/consistent-type-imports": "error",
      "typescript/no-explicit-any": "error",
      "typescript/no-floating-promises": "error",
      "typescript/no-misused-promises": "error",
      "typescript/prefer-readonly-parameter-types": "off",
      "unicorn/consistent-function-scoping": "error",
      "unicorn/no-null": "error",
      "unicorn/prefer-query-selector": "error",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: {
      maxWarnings: 0,
      reportUnusedDisableDirectives: "error",
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
      // 画面と共通の型（shared）も、サーバーと同じ規則で検査する。
      {
        name: "typed-values",
        specifier: "./server/scripts/lint-rules/plugin.ts",
      },
    ],
    overrides: [
      {
        files: ["shared/**"],
        rules: {
          "typed-values/boolean-flag-with-optional": "error",
          "typed-values/no-primitive-domain-types": "error",
          "typed-values/refine-field-presence": "error",
          "typed-values/unreachable-error": "error",
        },
      },
      {
        // 画面の操作は、前の操作が終わってから次へ進む。
        files: ["scripts/**", "server/test/e2e/**", "src/**/*-{browser,driver}.{ts,tsx}"],
        rules: {
          "no-await-in-loop": "off",
        },
      },
      {
        files: ["eslint.config.js"],
        rules: {
          "typescript/no-deprecated": "off",
          "typescript/no-unsafe-assignment": "off",
        },
      },
      {
        files: ["src/pages/studio-page/model/flowchart-editor/use-diagram-history.ts"],
        rules: {
          "typescript/prefer-nullish-coalescing": "off",
        },
      },
      {
        files: ["steiger.config.ts"],
        rules: {
          "typescript/no-unsafe-assignment": "off",
        },
      },
      {
        files: ["vite.config.ts"],
        rules: {
          "vite-plus/prefer-vite-plus-imports": "off",
        },
      },
    ],
  },
  plugins: lazyPlugins(() => [
    react(),
    babel({
      presets: [reactCompilerPreset()],
    }),
    appendLicenses("mermaid-prebundled.md", "missing-from-packages.md"),
    // テストの開発サーバーでは、フォルダを作ったり見張ったりしない。
    ...(process.env.VITEST === undefined ? [fileSyncPlugin(fileSyncDirectory)] : []),
  ]),
});
