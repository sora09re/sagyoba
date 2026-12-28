import { describe, expect, it } from "vite-plus/test";
import { RuleTester } from "vite-plus/lint/plugins-dev";

import { noRawTypingKeyRule } from "./no-raw-typing-key.ts";

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
});

const uiFile = "/repo/src/pages/studio-page/ui/common/inline-input-keyboard.ts";
const helperFile = "/repo/src/pages/studio-page/ui/common/typing-key.ts";
const testFile = "/repo/src/pages/studio-page/ui/common/inline-input-keyboard.test.ts";

describe("garden/no-raw-typing-key", () => {
  it("rejects reading composition state from key events outside isTypingKey", () => {
    expect(() => {
      tester.run("no-raw-typing-key", noRawTypingKeyRule, {
        invalid: [
          {
            code: "export const skip = (event: KeyboardEvent) => event.isComposing;",
            errors: [{ messageId: "useTypingKey" }],
            filename: uiFile,
          },
          {
            code: "export const skip = (event: { nativeEvent: KeyboardEvent }) => event.nativeEvent.isComposing;",
            errors: [{ messageId: "useTypingKey" }],
            filename: uiFile,
          },
          {
            code: "export const skip = (event: KeyboardEvent) => event.keyCode === 229;",
            errors: [{ messageId: "useTypingKey" }],
            filename: uiFile,
          },
        ],
        valid: [
          {
            code: "export const skip = (event: KeyboardEvent) => event.isComposing || event.keyCode === 229;",
            filename: helperFile,
          },
          {
            code: "export const skip = (event: KeyboardEvent) => event.isComposing;",
            filename: testFile,
          },
          {
            code: "export const skip = (state: { isComposing: boolean }) => state.isComposing;",
            filename: uiFile,
          },
        ],
      });
    }).not.toThrow();
  });
});
