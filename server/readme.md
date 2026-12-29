# サーバー

フォルダのファイルとブラウザの図を同期し、コメントを AI に渡すサーバーです。開発サーバー（Vite）と、配布するコマンドの両方で使います。構成は card-learning のサーバーに合わせています。

```text
shared/            画面とサーバーの両方が使う決まり（通信の形、コメントの読み方）。#shared/ で読み込む
server/src/
  main.ts          コマンドの入口
  bootstrap/       部品を組み立てる。具体的な実装を選ぶのは、ここだけ
  modules/
    files/         図とノートのファイル
    comments/      コメントと、AI がいる印
    ai-calls/      画面から AI を呼ぶ処理と、その許可
    images/        コメントに添えた画像やファイル
    delayed-comments/  後で送るコメント
    review-drafts/  まとめて頼むまでためる、レビューの下書き
    trash/         削除したファイルと、使われなくなった画像の片付け
    schedules/     決まった時刻に AI へ頼む予定と、動かした記録
    guide/         AI が読む説明、はじめての人への案内
    updates/       新しい版を探して入れ、起動し直す頼みを出す
    sync/          ブラウザとの通信
  shared/          サーバーの中で使う、外部処理を含まない道具
  adapters/        時計やファイルの読み取りなど、外部処理の道具
```

## 依存の向き

- 各モジュールは、使う層だけを持ちます。依存は、外側（`presentation`、`infrastructure`）から内側（`application`、`domain`）へ向けます。
- `domain` と `application` は、ファイル、通信、子プロセスに触りません。必要な処理は `application/ports.ts` に書き、`infrastructure` が実装します。
- ほかのモジュールを使うときは、相手の `public.ts` だけを読み込みます。

## 値の型

`domain`、`application`、2つの `shared` では、ただの `string` や `number` を型に使いません。ファイルの名前と中身のような、別の値の取り違えを型の検査で見つけるためです。

- 値ごとに、brand を付けた zod の schema を作ります。画面と共通の値は `shared/values.ts` に、サーバーだけの値は `server/src/shared/values.ts` か、使うモジュールに置きます。
- 外から届いた値は `unknown` で受け、schema で確かめてから使います。
- 有無がそろって変わる欄は、別々の省略できる欄にせず、場合ごとに型を分けます。

規則は `server/scripts/lint-rules/` にあり、リポジトリの一番上の lint では `shared/` に、サーバーの lint では `server/src/` に効きます。規則を止めるコメントは使いません。

## 検査

`vp run check:server` で、lint と型の検査、依存の向きの検査を行います。コミットのときと CI でも動きます。lint の規則は card-learning のサーバーと同じです。
