import { ActionIcon, Menu } from "@mantine/core";
import { Ellipsis, MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import { use, useState } from "react";
import {
  changeScrapPost,
  removeScrapPost,
  type ScrapEdit,
  type ScrapPost,
} from "../../../../entities/scrap";
import { t } from "../../../../shared/lib/i18n";
import { toDateTimeLabel } from "../../model/updated-at-label";
import { CardPinsContext, CommentOnElementContext } from "../comments/start-comment-context";
import { MarkdownPreview } from "../markdown-editor/markdown-preview";
import { ScrapPostForm } from "./scrap-post-form";

type ScrapPostViewProps = {
  readonly onEdit: (edit: ScrapEdit) => void;
  readonly onOpenFile: (name: string) => boolean;
  readonly post: ScrapPost;
};

/** スクラップの投稿1件。 */
export function ScrapPostView({ onEdit, onOpenFile, post }: ScrapPostViewProps) {
  const { at, id, name, text } = post;
  const [isEditing, setIsEditing] = useState(false);
  const pins = use(CardPinsContext)?.(id);
  const startComment = use(CommentOnElementContext);
  // ファイルに書いた日時が、ない日付のこともある。
  const label = Number.isNaN(Date.parse(at)) ? name : toDateTimeLabel(at);
  return (
    <li aria-label={name} className="scrap-post" data-card-id={id}>
      <div className="scrap-post-header">
        <time dateTime={at}>{label}</time>
        {pins !== undefined && <div className="scrap-post-pins">{pins}</div>}
        {startComment !== undefined && (
          <ActionIcon
            aria-label={t("「{0}」にコメントする", name)}
            color="gray"
            size="sm"
            title={t("コメント")}
            variant="subtle"
            onClick={() => {
              startComment(id);
            }}
          >
            <MessageSquarePlus size={14} />
          </ActionIcon>
        )}
        <PostMenu
          name={name}
          onRemove={() => {
            onEdit(removeScrapPost(id));
          }}
          onStartEditing={() => {
            setIsEditing(true);
          }}
        />
      </div>
      {isEditing ? (
        <ScrapPostForm
          isFocusedWhenShown
          submitLabel={t("保存")}
          text={text}
          onCancel={() => {
            setIsEditing(false);
          }}
          onSubmit={(next) => {
            onEdit(changeScrapPost(id, next));
            setIsEditing(false);
          }}
        />
      ) : (
        <MarkdownPreview text={text} onOpenFile={onOpenFile} />
      )}
    </li>
  );
}

function PostMenu({
  name,
  onRemove,
  onStartEditing,
}: {
  readonly name: string;
  readonly onRemove: () => void;
  readonly onStartEditing: () => void;
}) {
  return (
    // 「編集」のあとは、開いた欄へフォーカスを移すので、ボタンへは戻さない。
    <Menu position="bottom-end" returnFocus={false} shadow="md">
      <Menu.Target>
        <ActionIcon aria-label={t("「{0}」の操作", name)} color="gray" size="sm" variant="subtle">
          <Ellipsis size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<Pencil size={14} />} onClick={onStartEditing}>
          {t("編集")}
        </Menu.Item>
        <Menu.Item color="red" leftSection={<Trash2 size={14} />} onClick={onRemove}>
          {t("削除")}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
