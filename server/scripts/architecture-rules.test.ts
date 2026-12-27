import { describe, expect, it } from "vite-plus/test";
import {
  cycleViolations,
  dependencyViolation,
  layerViolation,
  suppressionViolation,
} from "./architecture-rules.ts";

describe("依存の方向", () => {
  it("domainからファイルの読み書きを参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/domain/card.ts",
        target: "node:fs/promises",
      }),
    ).toBeDefined();
  });

  it("domainから同じモジュールの保存実装を参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/domain/card.ts",
        target: "modules/library/infrastructure/sqlite.ts",
      }),
    ).toBeDefined();
  });

  it("別モジュールの内部へ参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/learning/application/review.ts",
        target: "modules/library/domain/card.ts",
      }),
    ).toBeDefined();
  });

  it("applicationから公開契約を参照できます", () => {
    expect(
      dependencyViolation({
        source: "modules/learning/application/review.ts",
        target: "modules/library/public.ts",
      }),
    ).toBeUndefined();
  });

  it("domainから別モジュールの公開契約も参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/learning/domain/review.ts",
        target: "modules/library/public.ts",
      }),
    ).toBeDefined();
  });

  it("保存実装から通信の入口を参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/infrastructure/db.ts",
        target: "modules/library/presentation/routes.ts",
      }),
    ).toBeDefined();
  });

  it("通信の入口からファイルの読み書きを参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/presentation/routes.ts",
        target: "node:fs/promises",
      }),
    ).toBeDefined();
  });

  it("domainから画面と共通の決まりを参照できます", () => {
    expect(
      dependencyViolation({
        source: "modules/library/domain/card.ts",
        target: "../../shared/comment-log.ts",
      }),
    ).toBeUndefined();
  });

  it.each(["modules/library/domain/card.ts", "shared/values.ts"])(
    "%sから、値の形を決めるzodだけは参照できます",
    (source) => {
      expect(dependencyViolation({ source, target: "zod" })).toBeUndefined();
      expect(dependencyViolation({ source, target: "ws" })).toBeDefined();
    },
  );
});

describe("画面と共通のshared", () => {
  it.each(["node:fs", "ws", "main.ts", "shared/values.ts"])("%sを参照できません", (target) => {
    expect(dependencyViolation({ source: "../../shared/values.ts", target })).toBeDefined();
  });

  it.each(["../../shared/folders.ts", "zod"])("%sを参照できます", (target) => {
    expect(dependencyViolation({ source: "../../shared/values.ts", target })).toBeUndefined();
  });
});

describe("実装を選ぶ所", () => {
  const target = "modules/files/infrastructure/file-repository.ts";

  it("bootstrapだけが、保存実装を参照できます", () => {
    expect(dependencyViolation({ source: "bootstrap/workspace.ts", target })).toBeUndefined();
    expect(dependencyViolation({ source: "adapters/read-text.ts", target })).toBeDefined();
    expect(dependencyViolation({ source: "main.ts", target })).toBeDefined();
  });
});

describe("モジュールの層", () => {
  it("決まった層のほかは置けません", () => {
    expect(layerViolation("modules/files/domain/has-conflict.ts")).toBeUndefined();
    expect(layerViolation("modules/files/public.ts")).toBeUndefined();
    expect(layerViolation("modules/files/utils/text.ts")).toBeDefined();
  });
});

describe("規則を止めるコメント", () => {
  it.each([
    "// oxlint-disable-next-line typed-values/no-primitive-domain-types",
    "// oxlint-disable-next-line no-await-in-loop, typed-values/unreachable-error -- 理由",
    "/* eslint-disable */",
    "// oxlint-disable-next-line -- 理由",
  ])("「%s」は使えません", (text) => {
    expect(suppressionViolation(text)).toBeDefined();
  });

  it("ほかの規則は、名前を書けば止められます", () => {
    expect(suppressionViolation("// oxlint-disable-next-line no-await-in-loop")).toBeUndefined();
    expect(suppressionViolation("// oxlint-disable sort-keys")).toBeUndefined();
  });
});

describe("循環参照", () => {
  it("循環参照を検出します", () => {
    expect(
      cycleViolations([
        { source: "a", target: "b" },
        { source: "b", target: "a" },
      ]),
    ).toHaveLength(1);
  });
});
