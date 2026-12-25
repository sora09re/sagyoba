import { t } from "../../../shared/lib/i18n";
import type { ErDB } from "mermaid/dist/diagrams/er/erDb.js";
import type { Attribute } from "mermaid/dist/diagrams/er/erTypes.js";
import { layoutErDiagram } from "./er-diagram-layout";
import { decodeMermaidText, fromLineBreakTags } from "./mermaid-text";
import type { ErDiagramAttribute, ErDiagramCardinality, TextDiagram } from "./types";
import { untitledImportTitles } from "./untitled-import";

export function importErDatabase(db: object, source: string): TextDiagram {
  if (!isErDb(db)) throw new Error(t("ER図のデータを読み取れませんでした。"));
  const entities = [...db.getEntities().values()];
  if (entities.length === 0)
    throw new Error(t("エンティティがある erDiagram を入力してください。"));
  const now = new Date().toISOString();
  return layoutErDiagram({
    id: crypto.randomUUID(),
    title: db.getDiagramTitle() || untitledImportTitles.er,
    type: "er",
    source,
    createdAt: now,
    updatedAt: now,
    erModel: {
      entities: entities.map((entity, index) => ({
        id: entity.id,
        name: decodeMermaidText(entity.label),
        alias: decodeMermaidText(entity.alias) || undefined,
        order: index + 1,
        attributes: entity.attributes.map(toAttribute),
      })),
      relationships: db.getRelationships().map((relationship, index) => ({
        id: `import_relationship_${index}`,
        fromEntityId: relationship.entityA,
        toEntityId: relationship.entityB,
        // Mermaid's cardB describes the left endpoint; cardA describes the right.
        fromCardinality: toCardinality(relationship.relSpec.cardB),
        toCardinality: toCardinality(relationship.relSpec.cardA),
        identifying: relationship.relSpec.relType === "IDENTIFYING",
        label: fromLineBreakTags(decodeMermaidText(relationship.roleA)),
        order: index + 1,
      })),
    },
  });
}

function toAttribute(attribute: Attribute, index: number): ErDiagramAttribute {
  const key = ["PK", "FK", "UK"]
    .filter((candidate) => attribute.keys.some((value) => value === candidate))
    .join(", ");
  if (!isAttributeKey(key)) throw new Error(t("未対応の属性キーです: {0}", key));
  return {
    id: `import_attribute_${index}`,
    name: attribute.name,
    type: attribute.type,
    key: key || undefined,
    comment:
      attribute.comment === "nullable"
        ? undefined
        : decodeMermaidText(attribute.comment) || undefined,
    nullable: attribute.comment === "nullable" ? true : undefined,
    order: index + 1,
  };
}

function isAttributeKey(key: string): key is NonNullable<ErDiagramAttribute["key"]> | "" {
  return ["", "PK", "FK", "UK", "PK, FK", "PK, UK", "FK, UK", "PK, FK, UK"].includes(key);
}

function toCardinality(value: string): ErDiagramCardinality {
  const cardinalities: Readonly<Record<string, ErDiagramCardinality>> = {
    ONLY_ONE: "one",
    ZERO_OR_ONE: "zero-or-one",
    ONE_OR_MORE: "one-or-more",
    ZERO_OR_MORE: "zero-or-more",
  };
  const cardinality = cardinalities[value];
  if (cardinality === undefined) throw new Error(t("未対応の多重度です: {0}", value));
  return cardinality;
}

function isErDb(db: object): db is ErDB {
  return (
    "getEntities" in db &&
    typeof db.getEntities === "function" &&
    "getRelationships" in db &&
    typeof db.getRelationships === "function"
  );
}
