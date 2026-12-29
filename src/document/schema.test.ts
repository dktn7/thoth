import { describe, expect, it } from "vitest";
import {
  A4_PORTRAIT_PAGE_SETTINGS,
  CANONICAL_SCHEMA_VERSION_V1,
  UNTITLED_DISPLAY_TITLE,
  canonicalDocumentV1Schema,
  deserializeCanonicalDocumentV1,
  displayTitle,
  parseCanonicalDocumentV1,
  serializeCanonicalDocumentV1,
  type CanonicalBlockV1,
  type CanonicalDocumentV1,
} from "./schema";
import { emptyDocumentFixture, threePageFixture } from "./fixtures";

function collectKeys(value: unknown, keys: string[] = []): string[] {
  if (Array.isArray(value)) {
    value.forEach((item) => collectKeys(item, keys));
  } else if (value !== null && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      keys.push(key);
      collectKeys(nested, keys);
    }
  }
  return keys;
}

function validDocument(): CanonicalDocumentV1 {
  return {
    schemaVersion: 1,
    id: "doc_test_0001",
    revision: 2,
    title: "Test document",
    pageSettings: {
      size: "A4",
      orientation: "portrait",
      marginMm: { top: 20, right: 20, bottom: 20, left: 20 },
    },
    blocks: [
      { id: "blk_test_0001", type: "heading", level: 2, text: "Section" },
      { id: "blk_test_0002", type: "paragraph", text: "Body text." },
    ],
    createdAt: "2026-12-28T09:00:00.000Z",
    updatedAt: "2026-12-28T09:05:00.000Z",
  };
}

describe("canonical document schema v1", () => {
  it("accepts a valid document and both fixtures", () => {
    expect(canonicalDocumentV1Schema.safeParse(validDocument()).success).toBe(true);
    expect(canonicalDocumentV1Schema.safeParse(emptyDocumentFixture).success).toBe(true);
    expect(canonicalDocumentV1Schema.safeParse(threePageFixture).success).toBe(true);
    expect(parseCanonicalDocumentV1(validDocument())).toEqual(validDocument());
    expect(CANONICAL_SCHEMA_VERSION_V1).toBe(1);
    expect(A4_PORTRAIT_PAGE_SETTINGS).toEqual({
      size: "A4",
      orientation: "portrait",
      marginMm: { top: 20, right: 20, bottom: 20, left: 20 },
    });
  });

  it("round-trips serialization with IDs, order, metadata and page settings", () => {
    const serialized = serializeCanonicalDocumentV1(threePageFixture);
    const restored = deserializeCanonicalDocumentV1(serialized);

    expect(restored).toEqual(threePageFixture);
    expect(restored.id).toBe(threePageFixture.id);
    expect(restored.revision).toBe(threePageFixture.revision);
    expect(restored.title).toBe(threePageFixture.title);
    expect(restored.pageSettings).toEqual(threePageFixture.pageSettings);
    expect(restored.createdAt).toBe(threePageFixture.createdAt);
    expect(restored.updatedAt).toBe(threePageFixture.updatedAt);
    expect(restored.blocks.map((block) => block.id)).toEqual(
      threePageFixture.blocks.map((block) => block.id),
    );
    expect(restored.blocks.map((block) => block.type)).toEqual(
      threePageFixture.blocks.map((block) => block.type),
    );
  });

  it("serializes only canonical fields and no BlockNote, ProseMirror or HTML data", () => {
    for (const document of [emptyDocumentFixture, threePageFixture]) {
      const serialized = serializeCanonicalDocumentV1(document);
      const parsed = JSON.parse(serialized) as Record<string, unknown>;

      expect(Object.keys(parsed).sort()).toEqual(
        [
          "blocks",
          "createdAt",
          "id",
          "pageSettings",
          "revision",
          "schemaVersion",
          "title",
          "updatedAt",
        ].sort(),
      );

      const pageSettings = parsed.pageSettings as Record<string, unknown>;
      expect(Object.keys(pageSettings).sort()).toEqual(["marginMm", "orientation", "size"]);
      expect(Object.keys(pageSettings.marginMm as object).sort()).toEqual([
        "bottom",
        "left",
        "right",
        "top",
      ]);

      for (const block of parsed.blocks as CanonicalBlockV1[]) {
        const expectedKeys = block.type === "heading" ? ["id", "level", "text", "type"] : ["id", "text", "type"];
        expect(Object.keys(block).sort()).toEqual(expectedKeys);
      }

      const lower = serialized.toLowerCase();
      expect(lower).not.toContain("blocknote");
      expect(lower).not.toContain("prosemirror");
      expect(serialized).not.toMatch(/<[a-z!/][^>]*>/i);

      const keys = collectKeys(parsed).map((key) => key.toLowerCase());
      const forbiddenKeyParts = ["blocknote", "prosemirror", "tiptap", "html", "dom", "content"];
      expect(keys.some((key) => forbiddenKeyParts.some((part) => key.includes(part)))).toBe(false);
    }
  });

  it("rejects unknown or missing schema versions", () => {
    for (const schemaVersion of [0, 2, "1", null, undefined]) {
      const result = canonicalDocumentV1Schema.safeParse({ ...validDocument(), schemaVersion });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(["schemaVersion"]);
      }
    }

    const newer = canonicalDocumentV1Schema.safeParse({ ...validDocument(), schemaVersion: 2 });
    expect(newer.success).toBe(false);
    if (!newer.success) {
      expect(newer.error.issues[0]?.message).toContain("Unsupported schema version");
    }
  });

  it("rejects unsupported block types and heading levels", () => {
    for (const type of ["list", "image", "table", "code"]) {
      const result = canonicalDocumentV1Schema.safeParse({
        ...validDocument(),
        blocks: [{ id: "blk_unknown_1", type, text: "Unsupported" }],
      });
      expect(result.success).toBe(false);
    }

    for (const level of [0, 4, -1, "1", 1.5]) {
      const result = canonicalDocumentV1Schema.safeParse({
        ...validDocument(),
        blocks: [{ id: "blk_heading_1", type: "heading", level, text: "Bad heading" }],
      });
      expect(result.success).toBe(false);
    }

    const badLevel = canonicalDocumentV1Schema.safeParse({
      ...validDocument(),
      blocks: [{ id: "blk_heading_1", type: "heading", level: 4, text: "Bad heading" }],
    });
    expect(badLevel.success).toBe(false);
    if (!badLevel.success) {
      expect(badLevel.error.issues[0]?.message).toContain("Heading level must be 1, 2 or 3.");
    }
  });

  it("rejects inline marks, HTML and vendor fields instead of stripping them", () => {
    const cases: unknown[] = [
      {
        ...validDocument(),
        blocks: [{ id: "blk_marked_1", type: "paragraph", text: "Bold", marks: [{ type: "bold" }] }],
      },
      {
        ...validDocument(),
        blocks: [{ id: "blk_html_1", type: "paragraph", text: "Bold", html: "<p><strong>Bold</strong></p>" }],
      },
      {
        ...validDocument(),
        blocks: [{ id: "blk_vendor_1", type: "paragraph", content: [{ type: "text", text: "Bold" }] }],
      },
      {
        ...validDocument(),
        blockNote: { version: "0.22.0", blocks: [] },
      },
      {
        ...validDocument(),
        pageSettings: { ...validDocument().pageSettings, extra: true },
      },
    ];

    for (const input of cases) {
      const result = canonicalDocumentV1Schema.safeParse(input);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((issue) => /Unrecognized key/.test(issue.message))).toBe(true);
      }
    }
  });

  it("rejects duplicate block IDs and a block ID equal to the document ID", () => {
    const duplicate = canonicalDocumentV1Schema.safeParse({
      ...validDocument(),
      blocks: [
        { id: "blk_same_1", type: "paragraph", text: "First" },
        { id: "blk_same_1", type: "paragraph", text: "Second" },
      ],
    });
    expect(duplicate.success).toBe(false);
    if (!duplicate.success) {
      expect(duplicate.error.issues[0]?.path).toEqual(["blocks", 1, "id"]);
      expect(duplicate.error.issues[0]?.message).toContain("Duplicate block ID");
    }

    const sameAsDocument = canonicalDocumentV1Schema.safeParse({
      ...validDocument(),
      blocks: [{ id: validDocument().id, type: "paragraph", text: "Conflicts with the document" }],
    });
    expect(sameAsDocument.success).toBe(false);
    if (!sameAsDocument.success) {
      expect(sameAsDocument.error.issues[0]?.path).toEqual(["blocks", 0, "id"]);
      expect(sameAsDocument.error.issues[0]?.message).toContain("document ID");
    }
  });

  it("rejects empty IDs, bad revisions, bad timestamps and wrong page settings", () => {
    const badInputs: unknown[] = [
      { ...validDocument(), id: "" },
      { ...validDocument(), blocks: [{ id: "", type: "paragraph", text: "No ID" }] },
      { ...validDocument(), revision: -1 },
      { ...validDocument(), revision: 1.5 },
      { ...validDocument(), revision: "2" },
      { ...validDocument(), createdAt: "2026-12-28" },
      { ...validDocument(), updatedAt: "not-a-date" },
      { ...validDocument(), title: 42 },
      { ...validDocument(), pageSettings: { ...validDocument().pageSettings, size: "Letter" } },
      { ...validDocument(), pageSettings: { ...validDocument().pageSettings, orientation: "landscape" } },
      {
        ...validDocument(),
        pageSettings: {
          ...validDocument().pageSettings,
          marginMm: { top: 25, right: 20, bottom: 20, left: 20 },
        },
      },
      { ...validDocument(), pageSettings: { size: "A4", orientation: "portrait" } },
      null,
      [],
      "document",
    ];

    for (const input of badInputs) {
      expect(canonicalDocumentV1Schema.safeParse(input).success).toBe(false);
    }
  });

  it("keeps the stored title user-controlled and shows a label for a blank title", () => {
    expect(displayTitle(UNTITLED_DISPLAY_TITLE)).toBe(UNTITLED_DISPLAY_TITLE);
    expect(displayTitle("")).toBe("Untitled document");
    expect(displayTitle("   \n\t ")).toBe("Untitled document");
    expect(displayTitle("  My guide  ")).toBe("  My guide  ");
    expect(displayTitle("Guide")).toBe("Guide");

    for (const title of ["", "   ", "  My guide  ", "Guide"]) {
      const parsed = parseCanonicalDocumentV1({ ...validDocument(), title });
      expect(parsed.title).toBe(title);
    }
  });

  it("rejects invalid input at the serialize and deserialize boundaries", () => {
    expect(() =>
      serializeCanonicalDocumentV1({ ...validDocument(), schemaVersion: 2 } as unknown as CanonicalDocumentV1),
    ).toThrow();
    expect(() =>
      serializeCanonicalDocumentV1({
        ...validDocument(),
        blocks: [
          { id: "blk_same_1", type: "paragraph", text: "First" },
          { id: "blk_same_1", type: "paragraph", text: "Second" },
        ],
      }),
    ).toThrow();
    expect(() => serializeCanonicalDocumentV1({ ...validDocument(), title: 42 } as unknown as CanonicalDocumentV1)).toThrow();
    expect(() => deserializeCanonicalDocumentV1("{not json")).toThrow("Document text is not valid JSON.");
    expect(() => deserializeCanonicalDocumentV1("{}")).toThrow();
    expect(() => deserializeCanonicalDocumentV1(JSON.stringify({ ...validDocument(), schemaVersion: 2 }))).toThrow();
  });
});
