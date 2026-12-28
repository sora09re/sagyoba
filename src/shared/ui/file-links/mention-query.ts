/** カーソルの前に書きかけの「@Ha」があれば、@ の後ろの文字を返す。 */
export function toMentionQuery(textBeforeCaret: string): string | undefined {
  return /(?:^|[^\w.])@([^\s@]*)$/u.exec(textBeforeCaret)?.[1];
}
