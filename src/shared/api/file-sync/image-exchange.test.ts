import { describe, expect, it, vi } from "vite-plus/test";
import type { CommentImage } from "#shared/comment-images.ts";
import { ImageContentSchema, ImageNameSchema, type ImageName } from "#shared/values.ts";
import { createImageExchange } from "./image-exchange";

const name = ImageNameSchema.parse("a.png");
const content = ImageContentSchema.parse("YQ==");

function start(isConnected: boolean) {
  const sendRead = vi.fn<(name: ImageName) => boolean>(() => isConnected);
  const sendSave = vi.fn<(image: CommentImage) => boolean>(() => isConnected);
  return { exchange: createImageExchange({ sendRead, sendSave }), sendRead };
}

describe("images of comments", () => {
  it("reads an image once, and asks again after reconnecting only when it has not arrived", async () => {
    const { exchange, sendRead } = start(true);
    const image = exchange.load(name);
    expect(exchange.load(name)).toBe(image);
    expect(sendRead).toHaveBeenCalledTimes(1);
    exchange.reconnect();
    expect(sendRead).toHaveBeenCalledTimes(2);
    exchange.receive({ content, name });
    await expect(image).resolves.toBe(content);
    exchange.reconnect();
    expect(sendRead).toHaveBeenCalledTimes(2);
  });

  it("tells whether an image was saved, also when the connection is lost", async () => {
    const { exchange } = start(true);
    const saved = exchange.save({ content, name });
    exchange.finishSaving({ isSaved: true, name });
    await expect(saved).resolves.toBe(true);
    const lost = exchange.save({ content, name });
    exchange.disconnect();
    await expect(lost).resolves.toBe(false);
    await expect(start(false).exchange.save({ content, name })).resolves.toBe(false);
  });
});
