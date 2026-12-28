/**
 * `garden/no-raw-typing-key`：キー入力が変換中かどうかは `isTypingKey` だけで見る。
 * `isComposing` だけを見ると、Safari が変換確定の後に送る keyCode 229 の Enter を確定操作と取り違える。
 */
import { defineRule } from "vite-plus/lint/plugins";
import type { ESTree } from "vite-plus/lint/plugins";

const allowedFile = /(?:^|\/)typing-key\.ts$/u;
const testFile = /\.(?:test|browser)\.tsx?$/u;

const identifierName = (node: ESTree.Node): string | undefined =>
  node.type === "Identifier" ? node.name : undefined;

const isNativeEventObject = (node: ESTree.Node): boolean =>
  identifierName(node) === "nativeEvent" ||
  (node.type === "MemberExpression" && identifierName(node.property) === "nativeEvent");

const isKeyboardCompositionRead = (node: ESTree.MemberExpression): boolean => {
  if (identifierName(node.property) !== "isComposing") {
    return false;
  }
  const objectName = identifierName(node.object);
  return objectName === "event" || isNativeEventObject(node.object);
};

const isKeyCode229 = (node: ESTree.BinaryExpression): boolean => {
  const sides = [node.left, node.right];
  const hasKeyCode = sides.some(
    (side) => side.type === "MemberExpression" && identifierName(side.property) === "keyCode",
  );
  const has229 = sides.some((side) => side.type === "Literal" && side.value === 229);
  return hasKeyCode && has229;
};

export const noRawTypingKeyRule = defineRule({
  create(context) {
    const filename = context.filename.replaceAll("\\", "/");
    if (allowedFile.test(filename) || testFile.test(filename)) {
      return {};
    }
    return {
      BinaryExpression: (node: ESTree.BinaryExpression) => {
        if (isKeyCode229(node)) {
          context.report({ messageId: "useTypingKey", node });
        }
      },
      MemberExpression: (node: ESTree.MemberExpression) => {
        if (isKeyboardCompositionRead(node)) {
          context.report({ messageId: "useTypingKey", node });
        }
      },
    };
  },
  meta: {
    docs: {
      description: "変換中のキーは isTypingKey で見る。",
    },
    messages: {
      useTypingKey:
        "変換中かどうかは `isTypingKey`（`src/pages/studio-page/ui/common/typing-key.ts`）で見てください。`isComposing` や `keyCode === 229` を直接見ると、Safari の変換確定 Enter を取り違えます。",
    },
    schema: [],
    type: "problem",
  },
});
