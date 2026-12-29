import { expect, it } from "vite-plus/test";
import { toGroupDisplayLabel } from "./c4-labels";
import { c4ComponentTemplate, c4ContainerTemplate, c4ContextTemplate } from "./c4-templates";
import { generateFlowchartMermaid } from "./flowchart-mermaid";

/** C4 のひな形を書き出した Mermaid が、mermaid で C4 の配色と境界つきで描けることを確かめる。 */
it.each([c4ContextTemplate, c4ContainerTemplate, c4ComponentTemplate])(
  "renders the $title template with mermaid",
  async (template) => {
    const { default: mermaid } = await import("mermaid");
    mermaid.initialize({ securityLevel: "strict", startOnLoad: false });
    const code = generateFlowchartMermaid(template);
    const { svg } = await mermaid.render(`c4-${crypto.randomUUID()}`, code);
    const document = new DOMParser().parseFromString(svg, "text/html");
    const text = document.body.textContent;

    expect(svg).not.toContain("Syntax error");
    const groups = toTemplateGroups(template);
    expect(document.querySelectorAll(".cluster")).toHaveLength(groups.length);
    expect(document.querySelectorAll(".cluster.c4Boundary")).toHaveLength(groups.length);
    for (const node of template.nodes) {
      expect(text).toContain(node.label);
    }
    for (const group of groups) {
      expect(text).toContain(toGroupDisplayLabel(group, groups, template.mode));
    }
    expect(text).toContain(template.title);
    expect(document.querySelectorAll(".node.c4ExternalSystem")).toHaveLength(1);
  },
);

function toTemplateGroups(template: typeof c4ContextTemplate) {
  return template.groups ?? [];
}
