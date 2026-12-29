import type { FlowchartDiagram, FlowchartGroup, FlowchartGroupKind } from "../studio-file/types";

// C4 のデプロイメント図の枠（デプロイメントノードとグループ）の欄を変える。

/** デプロイメントノードの技術を変える。空にすると技術を消す。 */
export function changeGroupTechnology(
  diagram: FlowchartDiagram,
  input: { readonly groupId: string; readonly technology: string },
): FlowchartDiagram {
  const technology = input.technology.trim();

  return updateGroup(diagram, input.groupId, (group) =>
    withOptionalField(group, "technology", technology),
  );
}

/**
 * デプロイメントノードの台数を変える。「x4」「× 4」のように書いても、表示で付ける「x」は外して「4」にする。
 * 空にすると台数を消す。Mermaid のラベルの「 x台数」と見分けられるよう、空白は詰める。
 */
export function changeGroupInstances(
  diagram: FlowchartDiagram,
  input: { readonly groupId: string; readonly instances: string },
): FlowchartDiagram {
  const instances = input.instances.replaceAll(/\s+/gu, "").replace(/^[x×]/iu, "");

  return updateGroup(diagram, input.groupId, (group) =>
    withOptionalField(group, "instances", instances),
  );
}

/**
 * 枠をデプロイメントノードかグループにする。グループには技術と台数が無いので、グループにするときは消す。
 */
export function changeGroupKind(
  diagram: FlowchartDiagram,
  input: { readonly groupId: string; readonly kind: FlowchartGroupKind },
): FlowchartDiagram {
  return updateGroup(diagram, input.groupId, (group) => {
    const { kind: _kind, ...deploymentNode } = group;
    const { instances: _instances, technology: _technology, ...rest } = deploymentNode;

    return input.kind === "group" ? { ...rest, kind: "group" } : deploymentNode;
  });
}

function updateGroup(
  diagram: FlowchartDiagram,
  groupId: string,
  update: (group: FlowchartGroup) => FlowchartGroup,
): FlowchartDiagram {
  return {
    ...diagram,
    groups: (diagram.groups ?? []).map((group) => (group.id === groupId ? update(group) : group)),
  };
}

function withOptionalField(
  group: FlowchartGroup,
  field: "instances" | "technology",
  value: string,
): FlowchartGroup {
  const { [field]: _value, ...rest } = group;

  return value === "" ? rest : { ...rest, [field]: value };
}
