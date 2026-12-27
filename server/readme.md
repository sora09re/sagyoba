# サーバー

フォルダのファイルとブラウザの図を同期し、コメントを AI に渡すサーバーです。開発サーバー（Vite）と、配布するコマンドの両方で使います。構成は card-learning のサーバーに合わせています。

## 依存の向き

`domain` と `application` が外部処理を必要とするときは、`application/ports.ts` に書き、`infrastructure` が実装します。依存の向きと層は `scripts/architecture-rules.ts` が検査します。

## 値の型

- 値ごとに、brand を付けた zod の schema を作ります。画面と共通の値は `shared/values.ts` に、サーバーだけの値は `server/src/shared/values.ts` か、使うモジュールに置きます。
- 外から届いた値は `unknown` で受け、schema で確かめてから使います。
