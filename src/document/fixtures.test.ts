import { describe, expect, it } from "vitest";
import {
  canonicalDocumentV1Schema,
  deserializeCanonicalDocumentV1,
  displayTitle,
  serializeCanonicalDocumentV1,
  type CanonicalDocumentV1,
} from "./schema";
import {
  emptyDocumentFixture,
  threePageFixture,
  threePageFixtureExpectations,
} from "./fixtures";

describe("canonical document fixtures", () => {
  it("validates both fixtures against the v1 schema", () => {
    expect(canonicalDocumentV1Schema.safeParse(emptyDocumentFixture).success).toBe(true);
    expect(canonicalDocumentV1Schema.safeParse(threePageFixture).success).toBe(true);
  });

  it("provides an empty fixture with a blank title shown as Untitled document", () => {
    expect(emptyDocumentFixture.blocks).toEqual([]);
    expect(emptyDocumentFixture.title).toBe("");
    expect(emptyDocumentFixture.revision).toBe(0);
    expect(displayTitle(emptyDocumentFixture.title)).toBe("Untitled document");
    expect(emptyDocumentFixture.pageSettings).toEqual({
      size: "A4",
      orientation: "portrait",
      marginMm: { top: 20, right: 20, bottom: 20, left: 20 },
    });
  });

  it("keeps unique, opaque block IDs in the three-page fixture", () => {
    const ids = threePageFixture.blocks.map((block) => block.id);
    const uniqueIds = new Set(ids);

    expect(uniqueIds.size).toBe(ids.length);
    expect(ids).not.toContain(threePageFixture.id);
    expect(serializeCanonicalDocumentV1(threePageFixture)).toBe(
      serializeCanonicalDocumentV1(deserializeCanonicalDocumentV1(serializeCanonicalDocumentV1(threePageFixture))),
    );
    expect(threePageFixture.blocks).not.toHaveLength(0);
    expect(ids.every((id) => id.trim().length > 0)).toBe(true);
  });

  it("contains heading levels 1 to 3, paragraphs and enough plain text for a multi-page document", () => {
    const headings = threePageFixture.blocks.filter((block) => block.type === "heading");
    const paragraphs = threePageFixture.blocks.filter((block) => block.type === "paragraph");
    const levels = new Set(headings.map((block) => block.level));
    const totalTextLength = threePageFixture.blocks.reduce((total, block) => total + block.text.length, 0);

    expect(levels).toEqual(new Set([1, 2, 3]));
    expect(paragraphs.length).toBeGreaterThan(10);
    expect(totalTextLength).toBeGreaterThan(9000);
    expect(threePageFixture.blocks.some((block) => block.text === "")).toBe(false);
  });

  it("marks the split paragraph and the keep-with-next heading for layout tests", () => {
    const { multiLineSplitParagraphId, keepWithNextHeadingId } = threePageFixtureExpectations;
    const splitParagraph = threePageFixture.blocks.find((block) => block.id === multiLineSplitParagraphId);
    const headingIndex = threePageFixture.blocks.findIndex((block) => block.id === keepWithNextHeadingId);
    const keepWithNextHeading = threePageFixture.blocks[headingIndex];
    const followingBlock = threePageFixture.blocks[headingIndex + 1];

    expect(splitParagraph?.type).toBe("paragraph");
    expect(splitParagraph?.text.length).toBeGreaterThan(1200);
    expect(keepWithNextHeading?.type).toBe("heading");
    expect(followingBlock?.type).toBe("paragraph");
    expect(threePageFixtureExpectations.pageCount).toBe(3);
    expect(threePageFixtureExpectations.pageNumbers).toEqual([1, 2, 3]);
  });

  it("round-trips the three-page fixture without changing block order", () => {
    const restored: CanonicalDocumentV1 = deserializeCanonicalDocumentV1(
      serializeCanonicalDocumentV1(threePageFixture),
    );

    expect(restored).toEqual(threePageFixture);
    expect(restored.blocks.map((block) => block.id)).toEqual(
      threePageFixture.blocks.map((block) => block.id),
    );
  });
});
