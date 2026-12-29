import { expect, it } from "vite-plus/test";
import { addSequenceExtension, updateSequenceExtension } from "./sequence-diagram-extension";
import { sequenceDiagramTemplate } from "./sequence-template";
import { byOrder } from "../../../../shared/lib/diagram-core";
it("keeps the order of messages when a new activation takes the first one", () => {
  const [, receiver] = sequenceDiagramTemplate.participants;
  const added = addSequenceExtension(sequenceDiagramTemplate, {
    kind: "activation",
    participantId: receiver?.id,
  });
  const activation = added.extensions!.at(-1)!;
  expect(activation.participantId).toBe(receiver?.id);

  const [first, second] = added.messages;
  const updated = updateSequenceExtension(added, {
    ...activation,
    coveredMessageIds: [first.id],
    extensionId: activation.id,
  });
  const messages = updated.messages.toSorted(byOrder);
  expect(messages.map(({ id, parentId }) => [id, parentId])).toEqual([
    [first.id, activation.id],
    [second.id, undefined],
  ]);
});
