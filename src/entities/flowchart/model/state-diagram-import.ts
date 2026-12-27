import { t } from "../../../shared/lib/i18n";
import { createAvailableId } from "./diagram-element-id";
import { decodeMermaidText } from "./mermaid-text";
import { layoutStateDiagram } from "./state-diagram-layout";
import type { NodeData, StateDB, Stmt } from "mermaid/dist/diagrams/state/stateDb.js";
import type { StateDiagramDirection, StateDiagramState, TextDiagram } from "./types";
import { untitledImportTitles } from "./untitled-import";

export function importStateDatabase(db: object, source: string): TextDiagram {
  if (!isStateDb(db)) throw new Error(t("状態遷移図のデータを読み取れませんでした。"));
  const { nodes, edges } = db.getData();
  if (nodes.length === 0) throw new Error(t("状態がある stateDiagram-v2 を入力してください。"));
  const ids = toStateIds(nodes);
  const idsWithDirection = new Set(toIdsWithDirection([...db.getStates().values()]));
  const states = nodes.map((node, index) =>
    Object.assign(
      toState(node, index, ids),
      idsWithDirection.has(node.id) ? { direction: toDirection(node.dir) } : {},
    ),
  );
  const now = new Date().toISOString();
  // 複合状態の枠が重ならないよう、読み込んだ図は自動で並べる。
  return layoutStateDiagram({
    id: crypto.randomUUID(),
    type: "state",
    source,
    title: db.getDiagramTitle() || untitledImportTitles.state,
    createdAt: now,
    updatedAt: now,
    stateModel: {
      states,
      transitions: edges.map((edge, index) => {
        const { label, guard, action } = parseTransitionLabel(toPlainText(edge.label ?? ""));
        return {
          id: `import_transition_${index}`,
          fromStateId: ids.get(edge.start) ?? edge.start,
          toStateId: ids.get(edge.end) ?? edge.end,
          label,
          guard,
          action,
          order: index + 1,
        };
      }),
    },
  });
}

function toState(
  node: NodeData,
  index: number,
  ids: ReadonlyMap<string, string>,
): StateDiagramState {
  if (node.description !== undefined && node.description.length > 0)
    throw new Error(t("複数行の状態説明はまだインポートできません。"));
  const kind = toKind(node.shape);
  const label = Array.isArray(node.label) ? node.label.join("\n") : (node.label ?? node.id);
  return {
    id: ids.get(node.id) ?? node.id,
    kind,
    label: stateLabel(kind, label),
    parentStateId: node.parentId === undefined ? undefined : ids.get(node.parentId),
    order: index + 1,
    position: { x: 72 + (index % 3) * 300, y: 80 + Math.floor(index / 3) * 192 },
  };
}

/** Mermaid の dir は、向きの指定がない複合状態でも TB になるので、direction の行がある複合状態を探す。 */
function toIdsWithDirection(statements: readonly Stmt[]): string[] {
  return statements.flatMap((statement) => {
    if (!("doc" in statement) || statement.doc === undefined) return [];
    const isWritten = statement.doc.some(({ stmt }) => stmt === "dir");
    return [...(isWritten ? [statement.id] : []), ...toIdsWithDirection(statement.doc)];
  });
}

function toDirection(value: string | undefined): StateDiagramDirection | undefined {
  return value === "BT" || value === "LR" || value === "RL" || value === "TB" ? value : undefined;
}

function toKind(shape: string): StateDiagramState["kind"] {
  const kinds: Readonly<Record<string, StateDiagramState["kind"]>> = {
    rect: "state",
    rectWithTitle: "state",
    roundedWithTitle: "composite",
    stateStart: "start",
    stateEnd: "end",
    start: "start",
    end: "end",
    choice: "choice",
    fork: "fork",
    join: "join",
  };
  const kind = kinds[shape];
  if (kind === undefined)
    throw new Error(t("ノート・並行領域を含む状態遷移図はまだインポートできません。"));
  return kind;
}

function parseTransitionLabel(value: string) {
  const match = /^(.*?)(?:\s*\[(.*)\])?(?:\s*\/\s*([\s\S]*))?$/u.exec(value.trim());
  return {
    label: optionalText(match?.[1]),
    guard: optionalText(match?.[2]),
    action: optionalText(match?.[3]),
  };
}

function toPlainText(value: string): string {
  const html = value.replaceAll(/<br\s*\/?\s*>/giu, "\n");
  return decodeMermaidText(
    new DOMParser().parseFromString(html, "text/html").body.textContent ?? "",
  );
}

function isStateDb(db: object): db is StateDB {
  return (
    "getStates" in db &&
    typeof db.getStates === "function" &&
    "getData" in db &&
    typeof db.getData === "function" &&
    "getDiagramTitle" in db &&
    typeof db.getDiagramTitle === "function"
  );
}

function toStateIds(nodes: readonly NodeData[]): ReadonlyMap<string, string> {
  const ids = new Map<string, string>();
  const used = nodes.map((node) => node.id);
  for (const node of nodes) {
    const id = /^[\p{L}_][\p{L}\p{N}_]*$/u.test(node.id)
      ? node.id
      : createAvailableId("import_state", used);
    ids.set(node.id, id);
    used.push(id);
  }
  return ids;
}

function optionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}

function stateLabel(kind: StateDiagramState["kind"], label: string): string {
  if (kind === "start") return t("開始");
  if (kind === "end") return t("終了");
  return toPlainText(label);
}
