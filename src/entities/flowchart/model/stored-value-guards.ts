/** 保存した値が、欄を読めるオブジェクトかどうか。 */
export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** 欄がないか、文字列か。 */
export function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

/** 同じ値が二度出てこないか。 */
export function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}
