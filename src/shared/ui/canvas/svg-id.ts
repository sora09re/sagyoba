export function toStableSvgId(input: string): string {
  return input.replaceAll(/[^a-zA-Z0-9_-]/gu, "-");
}
