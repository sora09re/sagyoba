import { t } from "../../../../shared/lib/i18n";
import { TextInput } from "@mantine/core";
import type { CSSProperties } from "react";
import { readPullRequest } from "../../model/flowchart-editor/pull-request-url";

/** 差分を見たい PR の URL を貼る欄。 */
export function PullRequestField({
  isConnected,
  onChange,
  style,
  url,
}: {
  readonly isConnected: boolean;
  readonly onChange: (url: string) => void;
  readonly style: CSSProperties;
  readonly url: string;
}) {
  const isInvalid = url.trim() !== "" && readPullRequest(url) === undefined;
  return (
    <TextInput
      description={
        isConnected
          ? t("「作成」を押すと、AI との会話が開きます。差分ができると、そこにリンクが届きます。")
          : t("つながっていないため、AI に頼めません。")
      }
      error={isInvalid ? t("GitHub の PR の URL を貼ってください。") : undefined}
      inputMode="url"
      label={t("PR の URL")}
      placeholder="https://github.com/owner/repo/pull/123"
      style={style}
      value={url}
      onChange={(event) => {
        onChange(event.currentTarget.value);
      }}
    />
  );
}
