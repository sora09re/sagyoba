/**
 * 画面のコードで、過去に繰り返した取り違えを防ぐ Oxlint の規則。
 */
import { definePlugin } from "vite-plus/lint/plugins";

import { noRawTypingKeyRule } from "./no-raw-typing-key.ts";

export default definePlugin({
  meta: { name: "garden" },
  rules: {
    "no-raw-typing-key": noRawTypingKeyRule,
  },
});
