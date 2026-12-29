import { expect, it } from "vite-plus/test";
import { AiEffortSchema, AiModelSchema } from "#shared/values.ts";
import { toEfforts } from "./ai-efforts";

const toModel = (name: string, efforts: readonly string[]) => ({
  efforts: efforts.map((effort) => AiEffortSchema.parse(effort)),
  name: AiModelSchema.parse(name),
});
const models = [
  toModel("gpt-a", ["low", "high", "max", "ultra"]),
  toModel("gpt-b", ["low", "high"]),
  toModel("gpt-unknown", []),
];

it.each([
  { efforts: ["low", "high", "max", "ultra"], model: "gpt-a" },
  { efforts: ["low", "high"], model: "gpt-b" },
  { efforts: [], model: "gpt-unknown" },
  { efforts: ["low", "high"], model: "gpt-typed" },
])("offers the levels of $model", ({ efforts, model }) => {
  expect(toEfforts(models, AiModelSchema.parse(model))).toStrictEqual(efforts);
});

it("offers only the levels every model has when no model is chosen", () => {
  expect(toEfforts(models)).toStrictEqual(["low", "high"]);
  expect(toEfforts([])).toStrictEqual([]);
});
