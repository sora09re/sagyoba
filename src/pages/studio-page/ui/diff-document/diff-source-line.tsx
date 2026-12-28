import type { DiffSource } from "#shared/diff-text.ts";
import { t } from "@/shared/lib/i18n";

/** 差分の先頭に書いた、PR とリポジトリとコミット。書いていないものは出さない。 */
export function DiffSourceLine({ source }: { readonly source: DiffSource }) {
  const { base, head, pr, repo } = source;
  const commits = [base, head].flatMap((commit) => (commit === undefined ? [] : [commit]));
  return (
    <>
      {pr !== undefined && <PullRequest url={pr} />}
      {repo !== undefined && (
        <span className="diff-document-repo" title={`${t("リポジトリ")}: ${repo}`}>
          {repo.replace(/[/\\]+$/u, "").replace(/^.*[/\\]/u, "")}
        </span>
      )}
      {commits.length > 0 && (
        <code title={`${t("比較したコミット")}: ${commits.join(" … ")}`}>
          {commits.map((commit) => toShortCommit(commit)).join(" … ")}
        </code>
      )}
    </>
  );
}

/** ファイルはもらったものかもしれないので、Web の URL だけをリンクにする。 */
function PullRequest({ url }: { readonly url: string }) {
  if (!/^https?:\/\//iu.test(url)) return <span>{url}</span>;
  const number = /\/pull\/(?<number>\d+)/u.exec(url)?.groups?.number;
  return (
    <a href={url} rel="noopener noreferrer" target="_blank" title={url}>
      {number === undefined ? t("PR を開く") : `PR #${number}`}
    </a>
  );
}

function toShortCommit(commit: string): string {
  return /^[\da-f]{40,64}$/iu.test(commit) ? commit.slice(0, 7) : commit;
}
