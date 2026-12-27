import type { AiSteps } from "#shared/ai-activity.ts";
import type { FileSyncClientMessage } from "#shared/sync-protocol.ts";
import type { StepsId } from "#shared/values.ts";
import { createImageExchange } from "./image-exchange";
import { createKeptLoader } from "./kept-loader";
import { createUpdateExchange } from "./update-status";

/** 頼んでから、返事を待って受け取るもの。send は、送れたかどうかを返す。 */
export function createExchanges(send: (message: FileSyncClientMessage) => boolean) {
  return {
    images: createImageExchange({
      sendRead: (name) => send({ data: { name }, type: "read-image" }),
      sendSave: (image) => send({ data: image, type: "save-image" }),
    }),
    steps: createKeptLoader<StepsId, AiSteps>((id) => send({ data: { id }, type: "read-steps" })),
    updates: createUpdateExchange((request) => send({ data: request, type: "update" })),
  };
}
