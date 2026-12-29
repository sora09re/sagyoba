import { useMermaidPreview } from "../../model/mermaid-output/use-mermaid-preview";

/** 見本の図。名前は隣に書くので、読み上げには出さない。 */
export function DiagramSample({ code }: { readonly code: string }) {
  const { svg } = useMermaidPreview(code);

  return (
    <span aria-hidden="true" className="diagram-sample" dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
