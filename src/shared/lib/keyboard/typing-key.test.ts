import { describe, expect, it } from "vite-plus/test";
import { isTypingKey } from "./typing-key";

const key = (isComposing: boolean, keyCode: number) => ({ isComposing, keyCode });

describe("isTypingKey", () => {
  it("treats composing keys and Safari's post-composition 229 as typing", () => {
    expect(isTypingKey(key(true, 13))).toBe(true);
    expect(isTypingKey(key(false, 229))).toBe(true);
    expect(isTypingKey(key(false, 13))).toBe(false);
  });
});
