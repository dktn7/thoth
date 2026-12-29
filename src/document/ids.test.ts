import { describe, expect, it } from "vitest";
import { canonicalDocumentV1Schema, type CanonicalDocumentV1 } from "./schema";
import { createBlockId, createDocumentId } from "./ids";

describe("document and block ID helpers", () => {
  it("adds the type prefix to a generated token", () => {
    expect(createDocumentId(() => "9f1c2a7e-8b64-4d3a-9f10-2c7b6e4a1d90")).toBe(
      "doc_9f1c2a7e-8b64-4d3a-9f10-2c7b6e4a1d90",
    );
    expect(createBlockId(() => "7c1e9a52-1b3d-4f80-a6e2-5d90c4b8f713")).toBe(
      "blk_7c1e9a52-1b3d-4f80-a6e2-5d90c4b8f713",
    );
  });

  it("calls the generator once per ID and returns different IDs for different tokens", () => {
    let calls = 0;
    const tokens = ["token_one", "token_two"];
    const nextToken = () => tokens[calls++] ?? "unexpected";

    const first = createBlockId(nextToken);
    const second = createBlockId(nextToken);

    expect(calls).toBe(2);
    expect(first).toBe("blk_token_one");
    expect(second).toBe("blk_token_two");
    expect(first).not.toBe(second);
  });

  it("rejects empty or whitespace-only tokens", () => {
    for (const token of ["", "   ", "\n\t"]) {
      expect(() => createDocumentId(() => token)).toThrow("ID token must not be empty.");
      expect(() => createBlockId(() => token)).toThrow("ID token must not be empty.");
    }
  });

  it("produces IDs accepted by the canonical document schema", () => {
    let counter = 0;
    const nextToken = () => `generated_${++counter}`;

    const document: CanonicalDocumentV1 = {
      schemaVersion: 1,
      id: createDocumentId(nextToken),
      revision: 0,
      title: "Generated IDs",
      pageSettings: {
        size: "A4",
        orientation: "portrait",
        marginMm: { top: 20, right: 20, bottom: 20, left: 20 },
      },
      blocks: [
        { id: createBlockId(nextToken), type: "heading", level: 1, text: "Heading" },
        { id: createBlockId(nextToken), type: "paragraph", text: "Paragraph" },
      ],
      createdAt: "2026-12-28T09:00:00.000Z",
      updatedAt: "2026-12-28T09:00:00.000Z",
    };

    const result = canonicalDocumentV1Schema.safeParse(document);
    expect(result.success).toBe(true);
    expect(document.id).toBe("doc_generated_1");
    expect(document.blocks.map((block) => block.id)).toEqual(["blk_generated_2", "blk_generated_3"]);
  });
});
