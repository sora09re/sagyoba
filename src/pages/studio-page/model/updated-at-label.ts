/** 一覧に出す更新日時。今年なら日付と時刻、前の年なら年を入れた日付にする。 */
export function toUpdatedAtLabel(updatedAt: string, now = new Date()): string {
  const date = new Date(updatedAt);
  const monthAndDay = `${date.getMonth() + 1}/${date.getDate()}`;
  if (date.getFullYear() !== now.getFullYear()) return `${date.getFullYear()}/${monthAndDay}`;

  return `${monthAndDay} ${toTime(date)}`;
}

/** 送る予定や投稿の日時。年をまたいでも、時刻まで出す。 */
export function toDateTimeLabel(at: string, now = new Date()): string {
  const date = new Date(at);
  const label = toUpdatedAtLabel(at, now);
  return date.getFullYear() === now.getFullYear() ? label : `${label} ${toTime(date)}`;
}

function toTime(date: Date): string {
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** 秒まで入れた時刻。短いあいだに続いたことを並べるときに使う。 */
export function toClockLabel(at: string): string {
  const date = new Date(at);
  return `${toTime(date)}:${String(date.getSeconds()).padStart(2, "0")}`;
}
