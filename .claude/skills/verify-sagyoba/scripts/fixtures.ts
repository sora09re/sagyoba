/** 確かめるあいだだけ使うファイルと、にせの AI。 */

export const seeds = {
  "board.md":
    "# 開発\n\n<!-- sagyoba-mode: kanban -->\n\n## 未着手\n\n- [ ] 検索\n  速くする\n- [ ] 画面\n\n## 作業中\n\n## 完了\n\n- [x] 公開\n",
  "memo.md": "# 決めること\n\n[注文の図](order.mmd) を見る。\n\n- 一つ目\n",
  "order.mmd":
    "flowchart LR\n  %% 注文の流れ\n  web[画面] -->|注文| api[注文API]\n  api --> db[(注文DB)]\n  style web fill:#fde68a\n",
};

/** 本物の AI を動かさないための、同じ名前のにせのコマンド。Claude だけは、決まった返事をする。 */
export const fakeAi = {
  agy: "#!/bin/sh\necho 'verification stub' >&2\nexit 1\n",
  claude: `#!/usr/bin/env node
require("node:fs").readFileSync(0, "utf8");
const print = (event) => console.log(JSON.stringify(event));
const content = [{ type: "tool_use", name: "Read", input: { file_path: "/work/設計.md" } }];
print({ type: "assistant", message: { content } });
setTimeout(() => print({ type: "result", is_error: false, result: "にせの AI の返事です。", session_id: "s-1" }), 2500);
`,
  codex: "#!/bin/sh\necho 'verification stub' >&2\nexit 1\n",
};
