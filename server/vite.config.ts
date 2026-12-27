import core from "ultracite/oxlint/core";
import vitest from "ultracite/oxlint/vitest";
import { defineConfig } from "vite-plus";
import type { OxlintConfig } from "vite-plus/lint";

/** サーバーの検査。card-learning のサーバーと同じ規則を使う。書式は、リポジトリの一番上の設定に合わせる。 */
const lint: OxlintConfig = {
  ...core,
  env: { builtin: true, node: true },
  // 画面を動かす確認は、リポジトリの一番上の設定で検査する。
  ignorePatterns: ["test/e2e/**"],
  jsPlugins: [
    "oxlint-plugin-complexity",
    { name: "ai-guard", specifier: "eslint-plugin-ai-guard" },
    { name: "landmines", specifier: "@interfere/landmines/testing" },
    { name: "typed-values", specifier: "./scripts/lint-rules/plugin.ts" },
  ],
  options: {
    maxWarnings: 0,
    reportUnusedDisableDirectives: "error",
    typeAware: true,
    typeCheck: true,
  },
  overrides: [
    ...(core.overrides ?? []),
    ...(vitest.overrides ?? []).map((override) => ({ ...override, files: ["**/*.test.ts"] })),
    // 前の操作の結果を確かめてから、次の操作へ進む。
    { files: ["**/*.test.ts"], rules: { "no-await-in-loop": "off" } },
  ],
  rules: {
    ...core.rules,
    "ai-guard/no-assertionless-test": "error",
    "ai-guard/no-placeholder-implementation": "error",
    "ai-guard/no-silent-fallback": "error",
    "ai-guard/no-tautological-assertion": "error",
    "ai-guard/no-test-env-branch": "error",
    complexity: "off",
    "complexity/complexity": ["error", { cognitive: 15, cyclomatic: 10 }],
    "landmines/no-fixed-sleep": "error",
    "landmines/no-flake-masking": "error",
    "max-depth": ["error", 3],
    "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true }],
    "typed-values/boolean-flag-with-optional": "error",
    "typed-values/no-primitive-domain-types": "error",
    "typed-values/refine-field-presence": "error",
    "typed-values/unreachable-error": "error",
  },
};

export default defineConfig({ lint });
