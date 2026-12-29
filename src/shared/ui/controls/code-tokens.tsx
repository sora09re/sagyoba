import "./code-tokens.css";

/** 同じ色で出す、続いた文字。className がなければ、色を付けない。 */
export type CodeToken = { readonly className?: string | undefined; readonly value: string };

/** 色を付けたコード。明るい画面と暗い画面で、色を替える。 */
export function CodeTokens({ tokens }: { readonly tokens: readonly CodeToken[] }) {
  return tokens.map(({ className, value }, index) =>
    className === undefined ? (
      value
    ) : (
      // 同じ文字が何度も出てくるので、順番で見分ける。コードが変われば、全部を描き直す。
      // oxlint-disable-next-line react/no-array-index-key
      <span key={index} className={`code-token-${className}`}>
        {value}
      </span>
    ),
  );
}
