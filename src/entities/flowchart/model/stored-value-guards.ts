export function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

export function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
