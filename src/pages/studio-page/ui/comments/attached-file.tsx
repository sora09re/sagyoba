import { Button, Modal, UnstyledButton } from "@mantine/core";
import { Download, FileText } from "lucide-react";
import { Children, Suspense, use, useState, type ReactNode } from "react";
import type { ImageContent, ImageName } from "#shared/values.ts";
import { t } from "@/shared/lib/i18n";
import { toPdf, toPreviewText } from "../../model/comments/file-preview";
import { CommentImagesContext } from "./comment-images-context";

type AttachedFileProps = {
  readonly children: ReactNode;
  readonly name: ImageName;
};

/** コメントに添えた、画像ではないファイル。押すと中身を見せる。大きいことがあるので、押すまで読まない。 */
export function AttachedFile({ children, name }: AttachedFileProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { load } = use(CommentImagesContext);
  const label = Children.toArray(children)
    .filter((child) => typeof child === "string")
    .join("");
  return (
    <>
      <UnstyledButton
        className="comment-file"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        <FileText aria-hidden size={16} />
        <span>{children}</span>
      </UnstyledButton>
      <Modal
        centered
        closeButtonProps={{ "aria-label": t("閉じる") }}
        opened={isOpen}
        size="xl"
        title={children}
        onClose={() => {
          setIsOpen(false);
        }}
      >
        {isOpen && (
          <Suspense fallback={t("読み込んでいます")}>
            <FileContent content={load(name)} label={label === "" ? name : label} name={name} />
          </Suspense>
        )}
      </Modal>
    </>
  );
}

function FileContent({
  content,
  label,
  name,
}: {
  readonly content: Promise<ImageContent | undefined>;
  readonly label: string;
  readonly name: ImageName;
}) {
  const loaded = use(content);
  if (loaded === undefined) return <p>{t("（ファイルが見つかりません）")}</p>;
  const preview = toPreviewText(name, loaded);
  return (
    <>
      {preview === undefined ? (
        <PdfContent content={loaded} label={label} />
      ) : (
        <pre className="comment-file-content">{preview.text}</pre>
      )}
      {preview?.isCut === true && <p>{t("長いので、はじめの部分だけを表示しています。")}</p>}
      <Button
        component="a"
        download={label}
        href={`data:application/octet-stream;base64,${loaded}`}
        leftSection={<Download size={16} />}
        variant="default"
      >
        {t("ダウンロード")}
      </Button>
    </>
  );
}

/** PDF は、ブラウザに付いている PDF の画面で見せる。付いていないブラウザでは、ダウンロードを案内する。 */
function PdfContent({
  content,
  label,
}: {
  readonly content: ImageContent;
  readonly label: string;
}) {
  const show = (frame: HTMLIFrameElement) => {
    const url = URL.createObjectURL(toPdf(content));
    frame.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  };
  if (!navigator.pdfViewerEnabled) {
    return (
      <p>{t("このファイルの中身は、ここでは表示できません。ダウンロードして開いてください。")}</p>
    );
  }
  // sandbox を付けると、Chrome は PDF を表示しない。中身は toPdf で必ず PDF として開く。
  // oxlint-disable-next-line react/iframe-missing-sandbox
  return <iframe className="comment-file-pdf" ref={show} title={label} />;
}
