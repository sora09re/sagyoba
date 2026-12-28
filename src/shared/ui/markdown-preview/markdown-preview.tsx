import { Markdown } from "@tanstack/markdown/react";
import {
  createContext,
  isValidElement,
  use,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { isExternalLink, toLinkedFileName } from "../file-links";
import { MarkdownDiagram } from "./markdown-diagram";
import { NoteImage } from "./note-image";
import { editedCellHref } from "./rendered-blocks";
import "./markdown-body.css";

/** 同じフォルダのファイルへのリンクを、画面の中で開く。開けるファイルがなければ false を返す。 */
type OpenFile = (name: string) => boolean;

const OpenFileContext = createContext<OpenFile>(() => false);
/** 書いているセルに出す欄。 */
const CellInputContext = createContext<ReactNode>(undefined);
const frontmatterPattern = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u;
const components = { a: MarkdownLink, img: NoteImage, pre: MarkdownCode };

/** Markdown を読む形で出す。Mermaid のコードは図にする。 */
export function MarkdownPreview({
  cellInput,
  onOpenFile,
  text,
}: {
  readonly cellInput?: ReactNode;
  readonly onOpenFile: OpenFile;
  readonly text: string;
}) {
  return (
    <OpenFileContext value={onOpenFile}>
      <CellInputContext value={cellInput}>
        <div className="markdown-body">
          <Markdown components={components}>{text.replace(frontmatterPattern, "")}</Markdown>
        </div>
      </CellInputContext>
    </OpenFileContext>
  );
}

function MarkdownLink({ children, href = "", ...props }: ComponentPropsWithoutRef<"a">) {
  const openFile = use(OpenFileContext);
  const cellInput = use(CellInputContext);
  if (href === editedCellHref && cellInput !== undefined) return cellInput;
  const isExternal = isExternalLink(href);
  return (
    <a
      {...props}
      href={href}
      {...(isExternal ? { rel: "noreferrer", target: "_blank" } : {})}
      onClick={(event) => {
        if (isExternal || href.startsWith("#")) return;
        // フォルダの中のファイルは、このサーバーからは直接開けない。
        event.preventDefault();
        openFile(toLinkedFileName(href));
      }}
    >
      {children}
    </a>
  );
}

type CodeProps = ComponentPropsWithoutRef<"pre"> & { readonly "data-lang"?: string };

function MarkdownCode({ children, ...props }: CodeProps) {
  const code = isValidElement<{ readonly children?: unknown }>(children)
    ? children.props.children
    : undefined;
  if (props["data-lang"] === "mermaid" && typeof code === "string") {
    return <MarkdownDiagram code={code} />;
  }
  return <pre {...props}>{children}</pre>;
}
