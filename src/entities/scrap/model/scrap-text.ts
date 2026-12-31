import { toUniqueTitle } from "../../../shared/lib/unique-title";

export type ScrapPost = {
  /** 書いた日時。「2026-12-31T23:40」の形で、書いた所の時刻のまま持つ。 */
  readonly at: string;
  /** 同じ見出しの投稿があっても見分けられる ID。 */
  readonly id: string;
  /** ファイルの中の見出し。コメントは、この名前で投稿を指す。 */
  readonly name: string;
  readonly text: string;
};

export type Scrap = {
  /** 最初の投稿より前に書いてある文。題名と印は除く。 */
  readonly intro: string;
  /** ファイルの中の順。画面から足すと、古いものから並ぶ。 */
  readonly posts: readonly ScrapPost[];
};

/** スクラップの md を書き換える。変えられないときは、渡された文をそのまま返す。 */
export type ScrapEdit = (text: string) => string;

type PostLines = ScrapPost & {
  /** 最後の行の次。 */
  readonly end: number;
  /** 見出しの行。 */
  readonly start: number;
};

/** 日時の見出しだけを投稿の始まりにする。投稿の中では、ほかの見出しを自由に使える。 */
const postPattern =
  /^## (?<name>(?<date>\d{4}-\d{2}-\d{2}) (?<time>\d{2}:\d{2})(?: \(\d+\))?)[ \t]*$/u;
const titlePattern = /^#[ \t]/u;
const markPattern = /^<!-- sagyoba-mode: scrap -->$/u;

export function readScrap(text: string): Scrap {
  const lines = text.split("\n");
  const posts = readPosts(lines);
  const intro = lines.slice(0, posts.at(0)?.start);
  return {
    intro: withoutHead(intro).join("\n").trim(),
    posts: posts.map(({ at, id, name, text: written }) => ({ at, id, name, text: written })),
  };
}

/** 終わりに投稿を足す。同じ分に2つ書いたら、コメントの付く先を見分けられるよう、見出しに番号を付ける。 */
export function addScrapPost(postText: string, now: Date): ScrapEdit {
  return (text) => {
    if (postText.trim() === "") return text;
    const names = readPosts(text.split("\n")).map(({ name }) => name);
    const name = toUniqueTitle(toPostName(now), names);
    return `${text.trimEnd()}\n\n## ${name}\n\n${toBody(postText)}\n`.trimStart();
  };
}

/** 投稿の文を変える。日時は変えないので、付けたコメントは外れない。 */
export function changeScrapPost(id: string, postText: string): ScrapEdit {
  return editPost(id, (lines, { end, start }) =>
    postText.trim() === ""
      ? lines
      : lines.toSpliced(start + 1, end - start - 1, "", ...toBody(postText).split("\n"), ""),
  );
}

export function removeScrapPost(id: string): ScrapEdit {
  return editPost(id, (lines, { end, start }) => lines.toSpliced(start, end - start));
}

function editPost(
  id: string,
  edit: (lines: readonly string[], post: PostLines) => readonly string[],
): ScrapEdit {
  return (text) => {
    const lines = text.split("\n");
    const post = readPosts(lines).find((candidate) => candidate.id === id);
    return post === undefined ? text : `${edit(lines, post).join("\n").trimEnd()}\n`;
  };
}

/** コードの中も見分けない。閉じていないコードがあっても、後ろの投稿が見えなくならないようにするため。 */
function readPosts(lines: readonly string[]): readonly PostLines[] {
  const counts = new Map<string, number>();
  const headings = lines.flatMap((line, start) => {
    const { date, name, time } = postPattern.exec(line)?.groups ?? {};
    return name === undefined ? [] : [{ at: `${date}T${time}`, name, start }];
  });
  return headings.map(({ at, name, start }, index) => {
    const count = counts.get(name) ?? 0;
    counts.set(name, count + 1);
    const end = headings.at(index + 1)?.start ?? lines.length;
    const text = lines
      .slice(start + 1, end)
      .join("\n")
      .trim();
    return { at, end, id: `${name}#${count}`, name, start, text };
  });
}

function withoutHead(lines: readonly string[]): readonly string[] {
  const title = lines.findIndex((line) => titlePattern.test(line));
  return lines.filter((line, index) => index !== title && !markPattern.test(line.trim()));
}

/** 投稿の見出しと同じ形の行は、そこで投稿が分かれないよう、ふつうの文にする。 */
function toBody(postText: string): string {
  return postText
    .trim()
    .split("\n")
    .map((line) => (postPattern.test(line) ? `\\${line}` : line))
    .join("\n");
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toPostName(now: Date): string {
  const date = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-");
  return `${date} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}
