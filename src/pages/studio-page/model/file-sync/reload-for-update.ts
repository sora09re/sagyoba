import type { AppVersion } from "#shared/values.ts";

const retryMilliseconds = 1000;
let opened: AppVersion | undefined;
let timer: ReturnType<typeof setInterval> | undefined;

/** サーバーが新しい版で起動し直していたら、画面も新しい版に読み込み直す。 */
export function receiveServerVersion({ version }: { readonly version: AppVersion }): void {
  opened ??= version;
  clearInterval(timer);
  if (version === opened) return;
  reloadWithoutLosingText();
  timer = setInterval(reloadWithoutLosingText, retryMilliseconds);
}

/** 書きかけのコメントは残らないので、送るか消すまで待つ。 */
function reloadWithoutLosingText(): void {
  const inputs = document.querySelectorAll<HTMLTextAreaElement>(
    ".comment-form-input textarea, textarea.comment-form-input",
  );
  if ([...inputs].some(({ value }) => value !== "")) return;
  clearInterval(timer);
  window.location.reload();
}
