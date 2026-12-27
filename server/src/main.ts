#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";
import { showInvisible } from "#shared/show-invisible.ts";
import { say } from "./adapters/system-language.ts";
import { defaultFolder, findDefaultFolder } from "./bootstrap/default-folder.ts";
import { connectAgents } from "./bootstrap/first-run.ts";
import { defaultPort, serve } from "./bootstrap/serve.ts";
import { defaultWaitSeconds, wait } from "./bootstrap/wait.ts";

const help = say({
  en: `Usage: sagyoba [folder] [options]
       sagyoba connect [folder]
       sagyoba wait [folder] [--name <name>] [--timeout <seconds>]

Keeps the .mmd, .md, and .tsv files in the folder (./${defaultFolder} if you leave it out) and the diagrams, notes, and tables in your browser in sync. You can view .html and .diff files and comment on them.
The folder is created if it does not exist. Git ignores ./${defaultFolder}. Name another folder to keep your files in Git.

  connect              Add one line to AGENTS.md and CLAUDE.md in the current folder, so that you can just tell your AI "check my Sagyoba comments"
  wait                 Wait for your next comment (your AI runs this)

Options:
  --port <number>      Port to use (${defaultPort} if you leave it out, or the next free one)
  --no-open            Do not open the browser
  --name <name>        For wait: leave out threads that another AI is answering
  --timeout <seconds>  For wait: how long to wait (${defaultWaitSeconds} if you leave it out)
  --help               Show this help
`,
  ja: `使い方: sagyoba [フォルダ] [オプション]
        sagyoba connect [フォルダ]
        sagyoba wait [フォルダ] [--name <名前>] [--timeout <秒>]

フォルダ（省略すると ./${defaultFolder}）の .mmd と .md と .tsv のファイルを、ブラウザの画面と両方向で同期します。.html と .diff は表示とコメントができます。
フォルダがなければ作ります。./${defaultFolder} の中は Git に入りません。Git に残すときは、別のフォルダを指定します。

  connect        今いるフォルダの AGENTS.md と CLAUDE.md に1行足し、AI に「Sagyoba のコメントを見て」と言うだけで通じるようにする
  wait           人のコメントが届くまで待つ（AI が使う）

オプション:
  --port <番号>  使うポート（省略すると ${defaultPort}。使用中なら次の番号を試す）
  --no-open      ブラウザを開かない
  --name <名前>  wait で、ほかの AI が応えている途中の会話を出さない
  --timeout <秒> wait で待つ長さ（省略すると ${defaultWaitSeconds}）
  --help         この説明を出す
`,
});

const connect = async (directory: string): Promise<void> => {
  const written = await connectAgents(process.cwd(), directory);
  process.stdout.write(
    written.length === 0
      ? say({ en: "The line is already there.\n", ja: "もう書いてあります。\n" })
      : say({
          en: `Added to ${written.join(" and ")}. Next time, you can just tell your AI "check my Sagyoba comments".\n`,
          ja: `${written.join(" と ")} に書きました。次から AI に「Sagyoba のコメントを見て」と言うだけで通じます。\n`,
        }),
  );
};

/** フォルダを開くほかに、1つ目の言葉で選べる仕事。 */
const commands = new Map([
  ["connect", connect],
  ["wait", wait],
]);

const main = async (): Promise<void> => {
  const { positionals, values } = parseArgs({
    allowNegative: true,
    allowPositionals: true,
    options: {
      help: { type: "boolean" },
      name: { type: "string" },
      open: { default: true, type: "boolean" },
      port: { type: "string" },
      timeout: { type: "string" },
    },
  });
  if (values.help === true) {
    process.stdout.write(help);
    return;
  }
  const command = commands.get(positionals[0] ?? "");
  const folders = command === undefined ? positionals : positionals.slice(1);
  if (folders.length > 1) {
    throw new Error(
      say({ en: "Give only one folder.", ja: "フォルダは1つだけ指定してください。" }),
    );
  }
  const directory =
    folders[0] === undefined ? findDefaultFolder(process.cwd()) : path.resolve(folders[0]);
  await (command === undefined
    ? serve(directory, { ...values, cliPath: import.meta.filename })
    : command(directory, values));
};

try {
  await main();
} catch (error) {
  console.error(showInvisible(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}
