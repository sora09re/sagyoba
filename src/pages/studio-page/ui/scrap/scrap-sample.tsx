import { readScrap } from "../../../../entities/scrap";
import { toDateTimeLabel } from "../../model/updated-at-label";
import "./scrap.css";

/** 「新規作成」に出す、スクラップの見本。 */
export function ScrapSample({ text }: { readonly text: string }) {
  return (
    <div aria-hidden="true" className="scrap-sample">
      {readScrap(text).posts.map((post) => (
        <div key={post.id}>
          <small>{toDateTimeLabel(post.at)}</small>
          <p>{post.text}</p>
        </div>
      ))}
    </div>
  );
}
