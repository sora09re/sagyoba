import { describe, expect, it } from "vite-plus/test";
import { sequenceDiagramTemplate } from "./sequence-template";
import { generateSequenceMermaid } from "./sequence-mermaid";
import type { SequenceArrowType, SequenceDiagram } from "./sequence-diagram-types";

describe("generateSequenceMermaid", () => {
  it("outputs participants and messages", () => {
    expect(generateSequenceMermaid(sequenceDiagramTemplate)).toContain(
      [
        "sequenceDiagram",
        "  participant participant_1 as 利用者",
        "  participant participant_2 as システム",
        "  participant_1->>participant_2: リクエスト",
        "  participant_2-->>participant_1: レスポンス",
      ].join("\n"),
    );
  });

  it("outputs standard Mermaid sequence arrow operators", () => {
    const arrowMessages: SequenceDiagram["messages"] = (
      [
        ["solid-line", "->"],
        ["dotted-line", "-->"],
        ["bidirectional-solid-arrow", "<<->>"],
        ["bidirectional-dotted-arrow", "<<-->>"],
        ["solid-cross", "-x"],
        ["dotted-cross", "--x"],
        ["solid-open-arrow", "-)"],
        ["dotted-open-arrow", "--)"],
      ] satisfies readonly [SequenceArrowType, string][]
    ).map(([type, operator], index) => ({
      fromParticipantId: "participant_1",
      id: `message_${index + 1}`,
      label: operator,
      order: index + 1,
      toParticipantId: "participant_2",
      type,
    }));

    expect(
      generateSequenceMermaid({ ...sequenceDiagramTemplate, messages: arrowMessages }),
    ).toContain(
      [
        "  participant_1->participant_2: ->",
        "  participant_1-->participant_2: -->",
        "  participant_1<<->>participant_2: <<->>",
        "  participant_1<<-->>participant_2: <<-->>",
        "  participant_1-xparticipant_2: -x",
        "  participant_1--xparticipant_2: --x",
        "  participant_1-)participant_2: -)",
        "  participant_1--)participant_2: --)",
      ].join("\n"),
    );
  });

  it("outputs participant kinds and autonumber", () => {
    expect(
      generateSequenceMermaid({
        ...sequenceDiagramTemplate,
        showSequenceNumbers: true,
        participants: [
          { id: "actor_1", kind: "actor", label: "利用者", order: 1 },
          { id: "api", kind: "boundary", label: "Public API", order: 2 },
          { id: "database", kind: "database", label: "User Database", order: 3 },
        ],
        messages: [
          {
            fromParticipantId: "actor_1",
            id: "message_1",
            label: "ログイン",
            order: 1,
            toParticipantId: "api",
            type: "sync",
          },
        ],
      }),
    ).toContain(
      [
        "sequenceDiagram",
        "  autonumber",
        "  actor actor_1 as 利用者",
        '  participant api@{ "type": "boundary" } as Public API',
        '  participant database@{ "type": "database" } as User Database',
        "  actor_1->>api: ログイン",
      ].join("\n"),
    );
  });
});
