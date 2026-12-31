import { useEffect, useRef } from "react";
import { addScrapPost, readScrap, type ScrapEdit } from "../../../../entities/scrap";
import { t } from "../../../../shared/lib/i18n";
import { EmptyMessage } from "../../../../shared/ui/app-character";
import { useKeyboardHeight } from "../comments/use-keyboard-height";
import { MarkdownPreview } from "../markdown-editor/markdown-preview";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { PaneTools } from "../pane-chrome/pane-tools";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { ScrapPostForm } from "./scrap-post-form";
import { ScrapPostView } from "./scrap-post";
import "../markdown-editor/markdown-editor.css";
import "./scrap.css";

type ScrapViewProps = {
  readonly document: { readonly text: string; readonly title: string };
  readonly onEdit: (edit: ScrapEdit) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** スクラップの画面。投稿を古いものから並べ、下の欄で書き足す。書いても AI には渡さない。 */
export function ScrapView({ document, onEdit, onOpenFile }: ScrapViewProps) {
  const viewRef = useRef<HTMLElement>(null);
  const postsRef = useRef<HTMLDivElement>(null);
  /** 開いたときと、自分で書き足したときだけ、一番下を見せる。AI が書き足しても、読んでいる所を動かさない。 */
  const endWantedRef = useRef<{ readonly from: string | undefined } | undefined>({
    from: undefined,
  });
  useKeyboardHeight(viewRef);
  const { intro, posts } = readScrap(document.text.replaceAll("\r\n", "\n"));

  useEffect(() => {
    const list = postsRef.current;
    const wanted = endWantedRef.current;
    // 書き足した投稿が届くまで待つ。
    if (wanted === undefined || wanted.from === document.text || list === null) return;
    endWantedRef.current = undefined;
    list.scrollTop = list.scrollHeight;
  });

  const edit = (change: ScrapEdit) => void onEdit(change);
  return (
    <section ref={viewRef} aria-label={document.title} className="app-panel scrap">
      <PaneTools>
        <HistoryButtons size="md" />
      </PaneTools>
      <div ref={postsRef} className="scrap-posts">
        <div className="scrap-column">
          {intro !== "" && <MarkdownPreview text={intro} onOpenFile={onOpenFile} />}
          {posts.length === 0 && intro === "" && (
            <EmptyMessage>{t("まだ投稿がありません。短い一言から始められます。")}</EmptyMessage>
          )}
          <ol>
            {posts.map((post) => (
              <ScrapPostView key={post.id} post={post} onEdit={edit} onOpenFile={onOpenFile} />
            ))}
          </ol>
        </div>
      </div>
      <div className="scrap-column">
        <ScrapPostForm
          isFocusedWhenShown={!isTouchScreen()}
          submitLabel={t("投稿")}
          onSubmit={(text) => {
            endWantedRef.current = { from: document.text };
            edit(addScrapPost(text, new Date()));
          }}
        />
      </div>
    </section>
  );
}
