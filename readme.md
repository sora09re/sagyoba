<img src="https://unpkg.com/sagyoba/assets/logo.png" alt="" width="96" height="96">

# Sagyoba

Edit Mermaid diagrams and notes in your browser, and talk about them with your AI coding agent in comments.

Sagyoba (作業場, "sah-gyoh-bah") is Japanese for "workshop".

[日本語の説明](#日本語)

![A short demo of Sagyoba. A comment on the "Charge the card" box asks what happens when the card is declined, and Claude replies that it added a path that emails the customer.](https://raw.githubusercontent.com/makkenno/sagyoba/main/docs/media/demo-en.gif)

- Your diagrams stay plain files (`.mmd` and `.md`) in a folder of your project. Edit them in the browser or in your editor. Both stay in sync.
- Click a box, leave a comment, and the AI fixes the diagram and replies there.
- It runs on your computer. Sagyoba does not send your diagrams anywhere.

## Start

You need [Node.js](https://nodejs.org/) 22 or later. Run this in your project:

```sh
npx sagyoba
```

1. Your browser opens with three small tutorials. Start with the diagram: it has a question for you.
2. To bring in your AI, copy the sentence shown in the terminal and paste it into your AI coding agent, such as Claude Code or Codex.
3. Press "Comment", then a box, and write what you want. The AI changes the file and replies there, then waits for your next comment.

Press Ctrl+C in the terminal to stop Sagyoba.

Your files go in a new `.sagyoba` folder, which Git ignores. To keep them in Git and share them, name another folder: `npx sagyoba ./diagrams`.

The second tutorial is a kanban board to practice giving work to your AI. The work on it is made up, so the AI is told to write only on that board. The third one has your AI make a real new file that explains something.

Sagyoba is in English and Japanese. The page follows your browser, and the terminal messages and the tutorials follow your system.

## What you can do

- Draw flowcharts (including C4 and data flow diagrams), sequence, class, state, and ER diagrams without knowing the Mermaid syntax.
- Bend the arrows of a flowchart: select an arrow and drag the handle in its middle. Double-click the handle to go back to the automatic shape.
- Write notes in Markdown, with tables you edit cell by cell, and view HTML pages that your AI made.
- Chat with your AI in a note of its own: choose "Chat with AI" under "New". If you do not name it, the AI gives it a title that sums up your first message.
- Keep a scrap, a plain Markdown file of short posts with the time you wrote them, and ask AI about a post when you want to: choose "Scrap" under "New".
- Move cards on a kanban board that is a plain Markdown file: choose "Kanban" under "New".
- Keep lists in a table that is a plain TSV file: edit the cells, paste from a spreadsheet, search, filter, sort, and comment on a row. Choose "Table" under "New".
- Read a pull request and ask about its lines: choose "Pull request diff" under "New" and paste the URL. AI makes the diff.
- Press "Comment", then a box, a line, or some text, to ask for a change.
- Ask AI to do something at a set time, such as a board every morning, and see when it ran and what it made. It runs only while Sagyoba is running.
- When the AI suggests what you might write next, press Tab in the empty reply box to put it in.
- Paste or drop images into a note.
- Attach images, PDFs, and text files such as txt, json, and csv to a comment or a chat: choose them with the button, paste them, or drop them. Press an attached file to see what is in it.
- Write a comment now and have it sent hours later, or at a time you choose. It also needs Sagyoba to be running, and is sent the next time you start it if the time has passed.
- Search the names, the text, and the comments of all your files at once.
- Duplicate a file. A chat is copied with what you said so far, so you can branch off from there.
- Sort files into folders by dragging them. Links and comments still work after a file moves.
- See which files and comments mention the file you have open.
- Save a diagram as PNG.

![A kanban board in Sagyoba with the columns To do, In progress, and Done.](https://unpkg.com/sagyoba/assets/kanban-en.png)

## Commands

| Command                        | What it does                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `npx sagyoba [folder]`         | Opens the folder (`./.sagyoba` if you leave it out). `--port <number>` and `--no-open` work too.             |
| `npx sagyoba connect [folder]` | Adds one line to `AGENTS.md` and `CLAUDE.md`, so that you can just tell your AI "check my Sagyoba comments". |
| `npx sagyoba wait [folder]`    | Waits for your next comment. Your AI runs this.                                                              |

## Good to know

- Checked on macOS with Claude Code, Codex, and Gemini. Windows, Linux, and other AI agents are not checked yet.
- Only this computer can connect to Sagyoba, and only with the URL shown in the terminal. The URL contains a key that changes each time you start Sagyoba. Do not share it: anyone on this computer who has it can read your files and start an AI with your permissions.
- Sagyoba asks npm once a day whether a new version is out, and shows an "Update" button when there is one. Your diagrams are not sent.
- When an AI reads your diagrams, their content goes to that AI service.
- On macOS and Linux, you can also start Claude Code, Codex, or Gemini (through the [Antigravity CLI](https://antigravity.google/docs/cli/headless), `agy`) from the page. An AI started this way changes files and runs commands without asking you each time. Sagyoba asks for your permission once for each folder.
- A folder from someone else can contain comments that look like yours. When a comment has no record of being written in Sagyoba on this computer, your AI gets it only after you check it on the page.
- Comments, attached files, and deleted files are kept in another `.sagyoba/` inside the folder you open. Deleted files and unused images are removed for good after 30 days; you can change this in the settings. Git ignores it too.

## License

[MIT](LICENSE). The licenses of the bundled libraries are in `dist/THIRD_PARTY_LICENSES.md` and `dist-cli/THIRD_PARTY_LICENSES.md`.

---

## 日本語

Mermaid の図とノートをブラウザで編集し、コメントで AI と話しながら直せる道具です。

![Sagyoba を使う様子の短い動画。「カードで支払う」の箱に「カードが使えなかったら、どうなる？」とコメントがあり、Claude が「お客さまにメールで知らせる流れを足しました。」と返事をしている。](https://raw.githubusercontent.com/makkenno/sagyoba/main/docs/media/demo-ja.gif)

- 図は、プロジェクトのフォルダの中の普通のファイル（`.mmd` と `.md`）です。ブラウザで直しても、エディターで直しても、もう片方に反映されます。
- 箱を押してコメントを書くと、AI が図を直し、その場所に返事をします。
- 自分の PC の中で動きます。Sagyoba が図を外へ送ることはありません。

### 始め方

[Node.js](https://nodejs.org/) 22 以上が必要です。プロジェクトのフォルダで、次のコマンドを実行します。

```sh
npx sagyoba
```

1. ブラウザが開き、小さなチュートリアルが3つ出ます。まず、質問が付いている図を開いてください。
2. AI と話すには、ターミナルに出る1文をコピーして、Claude Code や Codex など、使っている AI に貼ります。
3. 「コメント」を押してから箱を押し、してほしいことを書きます。AI はファイルを直してその場所に返事をし、次のコメントを待ちます。

止めるときは、ターミナルで Ctrl+C を押します。

ファイルは、自動で作る `.sagyoba` フォルダに入ります。このフォルダは Git に入りません。Git に残して共有するときは、`npx sagyoba ./diagrams` のように別のフォルダを指定します。

2つ目のチュートリアルは、カードの作業を AI に頼む練習のカンバンです。作業は架空なので、AI にはカンバンの中にだけ結果を書くように伝えています。3つ目では、何かを説明する新しいファイルを AI が実際に作ります。

### できること

- Mermaid の書き方を知らなくても、フローチャート（C4 と DFD を含む）、シーケンス図、クラス図、状態遷移図、ER 図を描けます。
- フローチャートの矢印を曲げられます。矢印を選び、真ん中のつまみをドラッグします。つまみをダブルクリックすると、自動の形に戻ります。
- Markdown のノートを書けます。表は、セルを押してそのまま直せます。AI が作った HTML も見られます。
- 「新規作成」の「AI との会話」で、AI と話すだけのノートを作れます。
- 「新規作成」の「PR の差分」に PR の URL を貼ると、AI が差分のファイルを作ります。行を選んで質問できます。
- 「新規作成」の「スクラップ」で、試したことや気づいたことを、時刻つきの短い投稿として書きためられます。聞きたい投稿にだけコメントして、AI に聞けます。中身は普通の Markdown です。
- 「新規作成」の「カンバン」で、カードを列に並べて動かせます。中身は普通の Markdown です。
- 「新規作成」の「テーブル」で、一覧を表にして、検索、絞り込み、並べ替えができます。スプレッドシートから貼り付けられ、行ごとにコメントできます。中身は普通の TSV です。
- 画面の右端の＋を押すと、読んでいるものの右に、新しい図やノートを並べて作れます。
- 「コメント」を押してから箱や線、文を選ぶと、直してほしいことを書けます。
- 毎朝のカンバン作りなどを、決めた時刻に AI へ頼めます。いつ動いて何ができたかも見られます。Sagyoba を開いているあいだだけ動きます。
- AI が次の一言の候補を出したら、空の返信欄で Tab を押すと入ります。
- ノートに、画像を貼り付けやドロップで入れられます。
- コメントや会話に、画像、PDF、txt・json・csv などのテキストファイルを添付できます。ボタンで選ぶほか、貼り付けやドロップでも添付できます。添付したファイルは、押すと中身を見られます。
- コメントを、何時間か後や、決めた日時に送れます。Sagyoba を閉じているあいだに時刻が過ぎたら、次に開いたときに送ります。
- すべてのファイルの名前、本文、コメントを、まとめて検索できます。
- ファイルを複製できます。AI との会話は、話した内容ごと複製して、そこから枝分かれさせられます。
- ノート、カンバン、テーブル、コメントで `@` を打つと、ほかのファイルへのリンクを入れられます。
- ファイルをドラッグして、フォルダに分けられます。動かしても、リンクとコメントは切れません。
- 開いているファイルに触れている、ほかのファイルやコメントを一覧で見られます。
- 図を PNG で保存できます。

![Sagyoba のカンバン。「未着手」「作業中」「完了」の列にカードが並んでいる。](https://unpkg.com/sagyoba/assets/kanban-ja.png)

### コマンド

| コマンド                         | すること                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npx sagyoba [フォルダ]`         | フォルダを開きます。省略すると `./.sagyoba` です。`--port <番号>` と `--no-open` も使えます。           |
| `npx sagyoba connect [フォルダ]` | `AGENTS.md` と `CLAUDE.md` に1行足し、AI に「Sagyoba のコメントを見て」と言うだけで通じるようにします。 |
| `npx sagyoba wait [フォルダ]`    | 次のコメントを待ちます。AI が使います。                                                                 |

### 知っておいてほしいこと

- 動作は Mac と Claude Code、Codex、Gemini で確認しています。Windows、Linux、ほかの AI ではまだ確認していません。
- つなげるのは同じ PC の中からだけで、ターミナルに出る URL が要ります。URL には、起動のたびに変わる合言葉が入っています。ほかの人に見せないでください。同じ PC を使う人が知ると、あなたのファイルを読んだり、あなたの権限で AI を動かしたりできます。
- 1日に1回、新しい版があるかを npm に問い合わせ、あれば画面に「更新する」のボタンを出します。設定の「新しい版を確認」で、すぐに調べることもできます。図の中身は送りません。
- AI が図を読むと、その内容は使っている AI のサービスに送られます。
- Mac と Linux では、画面から Claude Code、Codex、Gemini（[Antigravity CLI](https://antigravity.google/docs/cli/headless) の `agy` を使います）を呼ぶこともできます。呼んだ AI は、毎回の確認なしでファイルを変更し、コマンドを実行します。そのため、フォルダごとに、はじめに1回だけ許可を聞きます。
- もらったフォルダには、あなたが書いたように見えるコメントが入っていることがあります。この PC の Sagyoba で書いた記録がないコメントは、画面で確かめるまで AI に渡しません。
- コメント、添付した画像やファイル、消したファイルは、開いたフォルダの中にできる、もう1つの `.sagyoba/` に残ります。これも Git には入りません。
