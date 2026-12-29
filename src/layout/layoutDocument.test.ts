import { describe, expect, it } from "vitest";
import {
  A4_PORTRAIT_PAGE_SETTINGS,
  emptyDocumentFixture,
  threePageFixture,
  threePageFixtureExpectations,
  type CanonicalBlockV1,
  type CanonicalDocumentV1,
} from "@/document";
import {
  layoutDocument,
  PAGE_HEIGHT_MM,
  PAGE_STYLE_SPECS,
  PAGE_WIDTH_MM,
  type PageModel,
  type PageTextStyle,
  type TextMeasurer,
} from "./pageModel";

/**
 * Deterministic test metrics: each character in a style has a fixed width in
 * millimetres. This lets the tests prove wrapping, page breaks and page
 * continuation exactly, while the browser adapter measures real fonts.
 */
const CHAR_WIDTH_MM: Record<PageTextStyle, number> = {
  h1: 3.8,
  h2: 2.75,
  h3: 2.2,
  body: 1.86,
};

const fixedWidthMeasurer: TextMeasurer = (text, style) => text.length * CHAR_WIDTH_MM[style];

/** Nine millimetres per character, for all styles. Gives 18 body chars per line. */
const nineMmPerChar: TextMeasurer = (text) => text.length * 9;

function makeDocument(
  blocks: CanonicalBlockV1[],
  overrides: Partial<Pick<CanonicalDocumentV1, "id" | "revision" | "title">> = {},
): CanonicalDocumentV1 {
  return {
    schemaVersion: 1,
    id: "doc_layout_test",
    revision: 0,
    title: "Layout test",
    pageSettings: A4_PORTRAIT_PAGE_SETTINGS,
    blocks,
    createdAt: "2026-12-28T09:00:00.000Z",
    updatedAt: "2026-12-28T09:00:00.000Z",
    ...overrides,
  };
}

function lineHeightFor(style: PageTextStyle): number {
  return PAGE_STYLE_SPECS[style].lineHeightMm;
}

function expectAllLinesInsidePageBox(pages: PageModel[]): void {
  for (const page of pages) {
    for (const line of page.lines) {
      expect(line.xMm).toBe(20);
      expect(line.yMm).toBeGreaterThanOrEqual(20);
      expect(line.yMm + lineHeightFor(line.style)).toBeLessThanOrEqual(
        PAGE_HEIGHT_MM - 20 + 0.001,
      );
    }
  }
}

describe("layoutDocument", () => {
  it("lays out the empty document as one empty A4 page numbered 1", () => {
    const pages = layoutDocument(emptyDocumentFixture, fixedWidthMeasurer);
    expect(pages).toEqual([
      { pageNumber: 1, widthMm: 210, heightMm: 297, lines: [] },
    ]);
  });

  it("always returns at least one page for empty or minimal documents", () => {
    const documents = [
      makeDocument([]),
      makeDocument([{ id: "blk_empty", type: "paragraph", text: "" }]),
      makeDocument([{ id: "blk_head", type: "heading", level: 2, text: "Only heading" }]),
      makeDocument([{ id: "blk_empty_head", type: "heading", level: 3, text: "   " }]),
    ];

    for (const document of documents) {
      const pages = layoutDocument(document, fixedWidthMeasurer);
      expect(pages).toHaveLength(1);
      expect(pages[0].pageNumber).toBe(1);
      expect(pages[0].widthMm).toBe(PAGE_WIDTH_MM);
      expect(pages[0].heightMm).toBe(PAGE_HEIGHT_MM);
      expect(pages[0].lines.length).toBe(document.blocks.length);
    }
  });

  it("lay out the three-page fixture on three pages with page numbers 1 to 3", () => {
    const pages = layoutDocument(threePageFixture, fixedWidthMeasurer);

    expect(pages.map((page) => page.pageNumber)).toEqual([
      ...threePageFixtureExpectations.pageNumbers,
    ]);
    expect(pages).toHaveLength(threePageFixtureExpectations.pageCount);
    expectAllLinesInsidePageBox(pages);

    for (const page of pages) {
      expect(page.widthMm).toBe(210);
      expect(page.heightMm).toBe(297);
    }

    // Every line fits the content width, and every block appears in reading
    // order with all of its words kept.
    const allLines = pages.flatMap((page) => page.lines);
    for (const line of allLines) {
      expect(fixedWidthMeasurer(line.text, line.style)).toBeLessThanOrEqual(170 + 0.001);
    }

    const blockOrder = threePageFixture.blocks.map((block) => block.id);
    const seenBlockIds: string[] = [];
    for (const line of allLines) {
      if (seenBlockIds[seenBlockIds.length - 1] !== line.blockId) {
        seenBlockIds.push(line.blockId);
      }
    }
    expect(seenBlockIds).toEqual(blockOrder);

    for (const block of threePageFixture.blocks) {
      const blockLines = allLines.filter((line) => line.blockId === block.id);
      expect(blockLines.length).toBeGreaterThan(0);
      expect(blockLines.map((line) => line.text).join(" ")).toBe(
        block.text.replace(/\s+/g, " ").trim(),
      );
    }

    // The long paragraph continues from page 1 onto page 2.
    const splitParagraphId = threePageFixtureExpectations.multiLineSplitParagraphId;
    const paragraphPages = pages
      .filter((page) => page.lines.some((line) => line.blockId === splitParagraphId))
      .map((page) => page.pageNumber);
    expect(paragraphPages).toEqual([1, 2]);

    // The heading is not the last line on its page, and the first line of the
    // following paragraph is on the same page, right after the heading.
    const headingId = threePageFixtureExpectations.keepWithNextHeadingId;
    const headingBlockIndex = threePageFixture.blocks.findIndex((block) => block.id === headingId);
    const nextBlockId = threePageFixture.blocks[headingBlockIndex + 1].id;
    const headingPage = pages.find((page) =>
      page.lines.some((line) => line.blockId === headingId),
    );
    expect(headingPage).toBeDefined();

    const pageLines = headingPage!.lines;
    const headingLineIndexes = pageLines
      .map((line, index) => (line.blockId === headingId ? index : -1))
      .filter((index) => index >= 0);
    expect(headingLineIndexes.length).toBeGreaterThan(0);

    const lastHeadingLineIndex = headingLineIndexes[headingLineIndexes.length - 1];
    expect(lastHeadingLineIndex).toBeLessThan(pageLines.length - 1);
    expect(pageLines[lastHeadingLineIndex + 1].blockId).toBe(nextBlockId);
  });

  it("wraps words within the content width and keeps the type scale", () => {
    const document = makeDocument([
      {
        id: "blk_wrap",
        type: "paragraph",
        text: "one two three four five six seven eight nine",
      },
    ]);

    const pages = layoutDocument(document, nineMmPerChar);
    expect(pages).toHaveLength(1);
    expect(pages[0].lines.map((line) => line.text)).toEqual([
      "one two three four",
      "five six seven",
      "eight nine",
    ]);

    const bodyLineHeight = PAGE_STYLE_SPECS.body.lineHeightMm;
    expect(pages[0].lines.map((line) => line.yMm)).toEqual([20, 20 + bodyLineHeight, 20 + bodyLineHeight * 2].map((value) => Math.round(value * 1000) / 1000));
    for (const line of pages[0].lines) {
      expect(line.style).toBe("body");
      expect(line.xMm).toBe(20);
      expect(line.blockId).toBe("blk_wrap");
      expect(nineMmPerChar(line.text, "body")).toBeLessThanOrEqual(170);
    }
  });

  it("collapses whitespace runs and trims block edges for line boxes", () => {
    const document = makeDocument([
      { id: "blk_space", type: "paragraph", text: "  alpha   beta\n gamma  " },
    ]);

    const pages = layoutDocument(document, nineMmPerChar);
    expect(pages[0].lines.map((line) => line.text)).toEqual(["alpha beta gamma"]);
  });

  it("breaks a word that is wider than the content width without dropping characters", () => {
    const word = "abcdefghijklmnopqrstuvwxyz";
    const document = makeDocument([{ id: "blk_long_word", type: "paragraph", text: word }]);

    const pages = layoutDocument(document, nineMmPerChar);
    const lines = pages[0].lines;
    expect(lines.map((line) => line.text)).toEqual(["abcdefghijklmnopqr", "stuvwxyz"]);
    for (const line of lines) {
      expect(nineMmPerChar(line.text, "body")).toBeLessThanOrEqual(170);
    }
    expect(lines.map((line) => line.text).join("")).toBe(word);
  });

  it("continues a long paragraph on the next page without clipping or shrinking", () => {
    const text = Array.from({ length: 240 }, () => "word").join(" ");
    const document = makeDocument([{ id: "blk_long", type: "paragraph", text }]);

    const pages = layoutDocument(document, nineMmPerChar);
    expect(pages).toHaveLength(2);
    expectAllLinesInsidePageBox(pages);

    const pageOne = pages[0];
    const pageTwo = pages[1];
    expect(pageOne.pageNumber).toBe(1);
    expect(pageTwo.pageNumber).toBe(2);
    expect(pageOne.lines.length).toBeGreaterThan(0);
    expect(pageTwo.lines.length).toBeGreaterThan(0);

    // The continuation starts again on the next page without a new paragraph gap.
    expect(pageOne.lines[0].blockId).toBe("blk_long");
    expect(pageTwo.lines[0].blockId).toBe("blk_long");
    expect(pageTwo.lines[0].yMm).toBe(20);
    expect(pageTwo.lines[0].xMm).toBe(20);

    const allLines = pages.flatMap((page) => page.lines);
    expect(allLines.map((line) => line.text).join(" ")).toBe(text);
    expect(allLines.length).toBeGreaterThan(pageOne.lines.length);
  });

  describe("heading keep-with-next", () => {
    /** 288 two-letter words wrap to exactly 48 body lines with the 9 mm measurer. */
    const fillerText = Array.from({ length: 288 }, () => "aa").join(" ");

    it("moves a heading to the next page with the first line of the following paragraph", () => {
      const document = makeDocument([
        { id: "blk_filler", type: "paragraph", text: fillerText },
        { id: "blk_keep_heading", type: "heading", level: 3, text: "Kept heading" },
        { id: "blk_after_heading", type: "paragraph", text: "Following paragraph text" },
      ]);

      const pages = layoutDocument(document, nineMmPerChar);
      expect(pages).toHaveLength(2);

      const pageOne = pages[0];
      const pageTwo = pages[1];
      expect(pageOne.lines.every((line) => line.blockId === "blk_filler")).toBe(true);
      expect(pageOne.lines).toHaveLength(48);

      // Without the rule the heading would fit alone at the bottom of page 1.
      const fillerBottom = pageOne.lines[pageOne.lines.length - 1].yMm + lineHeightFor("body");
      expect(fillerBottom + PAGE_STYLE_SPECS.h3.spaceBeforeMm + PAGE_STYLE_SPECS.h3.lineHeightMm).toBeLessThanOrEqual(277);

      expect(pageTwo.lines[0]).toMatchObject({
        blockId: "blk_keep_heading",
        text: "Kept heading",
        style: "h3",
        xMm: 20,
        yMm: 20,
      });

      const firstFollowingLine = pageTwo.lines.find(
        (line) => line.blockId === "blk_after_heading",
      );
      expect(firstFollowingLine).toBeDefined();
      expect(firstFollowingLine!.yMm).toBe(
        Math.round(
          (20 +
            PAGE_STYLE_SPECS.h3.lineHeightMm +
            PAGE_STYLE_SPECS.body.spaceBeforeMm) *
            1000,
        ) / 1000,
      );
      expect(pageTwo.lines[pageTwo.lines.length - 1].blockId).not.toBe("blk_keep_heading");
    });

    it("keeps a run of consecutive headings together with the text that follows", () => {
      const document = makeDocument([
        { id: "blk_filler", type: "paragraph", text: fillerText },
        { id: "blk_chain_h2", type: "heading", level: 2, text: "Chain one" },
        { id: "blk_chain_h3", type: "heading", level: 3, text: "Chain two" },
        { id: "blk_chain_body", type: "paragraph", text: "Body after chain" },
      ]);

      const pages = layoutDocument(document, nineMmPerChar);
      expect(pages).toHaveLength(2);

      const pageTwo = pages[1];
      expect(pageTwo.lines.slice(0, 3).map((line) => line.blockId)).toEqual([
        "blk_chain_h2",
        "blk_chain_h3",
        "blk_chain_body",
      ]);
      expect(pageTwo.lines[0].yMm).toBe(20);
      expect(pageTwo.lines[1].yMm).toBe(
        Math.round(
          (20 + PAGE_STYLE_SPECS.h2.lineHeightMm + PAGE_STYLE_SPECS.h3.spaceBeforeMm) * 1000,
        ) / 1000,
      );
      expect(pageTwo.lines[2].yMm).toBe(
        Math.round(
          (pageTwo.lines[1].yMm +
            PAGE_STYLE_SPECS.h3.lineHeightMm +
            PAGE_STYLE_SPECS.body.spaceBeforeMm) *
            1000,
        ) / 1000,
      );
    });

    it("allows a heading with no following block to stay at the end of a page", () => {
      const document = makeDocument([
        { id: "blk_filler", type: "paragraph", text: fillerText },
        { id: "blk_final_heading", type: "heading", level: 3, text: "Final heading" },
      ]);

      const pages = layoutDocument(document, nineMmPerChar);
      expect(pages).toHaveLength(1);
      const lastLine = pages[0].lines[pages[0].lines.length - 1];
      expect(lastLine.blockId).toBe("blk_final_heading");
      expect(lastLine.yMm).toBe(
        Math.round(
          (20 +
            48 * PAGE_STYLE_SPECS.body.lineHeightMm +
            PAGE_STYLE_SPECS.h3.spaceBeforeMm) *
            1000,
        ) / 1000,
      );
    });
  });

  it("keeps earlier lines in place when only a later block, title or revision changes", () => {
    const before = layoutDocument(threePageFixture, fixedWidthMeasurer);

    const lastBlockId = threePageFixture.blocks[threePageFixture.blocks.length - 1].id;
    const changedBlocks = threePageFixture.blocks.map((block) =>
      block.id === lastBlockId
        ? {
            ...block,
            text: `Short final text. ${"Extra words to move only the last block. ".repeat(30)}`,
          }
        : block,
    );
    const after = layoutDocument(
      makeDocument(changedBlocks, { id: "doc_other", revision: 99, title: "Another title" }),
      fixedWidthMeasurer,
    );

    const linesBeforeLastBlock = (pages: PageModel[]) =>
      pages.flatMap((page) =>
        page.lines
          .filter((line) => line.blockId !== lastBlockId)
          .map((line) => ({ pageNumber: page.pageNumber, ...line })),
      );

    expect(linesBeforeLastBlock(after)).toEqual(linesBeforeLastBlock(before));

    const titleAndRevisionChange = layoutDocument(
      { ...threePageFixture, title: "Renamed document", revision: 42 },
      fixedWidthMeasurer,
    );
    expect(titleAndRevisionChange).toEqual(before);
  });

  it("derives page count from laid-out lines, not from the number of headings", () => {
    // Many short headings still fit on one page.
    const manyHeadings = makeDocument(
      Array.from({ length: 12 }, (_, index) => ({
        id: `blk_heading_${index + 1}`,
        type: "heading" as const,
        level: 2 as const,
        text: `Heading ${index + 1}`,
      })),
    );
    const headingPages = layoutDocument(manyHeadings, fixedWidthMeasurer);
    expect(manyHeadings.blocks).toHaveLength(12);
    expect(headingPages).toHaveLength(1);

    // A long paragraph with no headings needs more than one page.
    const longText = Array.from({ length: 240 }, () => "word").join(" ");
    const noHeadings = makeDocument([{ id: "blk_no_headings", type: "paragraph", text: longText }]);
    const paragraphPages = layoutDocument(noHeadings, nineMmPerChar);
    expect(noHeadings.blocks.some((block) => block.type === "heading")).toBe(false);
    expect(paragraphPages.length).toBeGreaterThan(1);
    expect(paragraphPages.every((page) => page.lines.every((line) => line.style === "body"))).toBe(
      true,
    );
  });

  it("uses the injected measurer for every wrapped line", () => {
    const calls: Array<{ text: string; style: PageTextStyle }> = [];
    const trackingMeasurer: TextMeasurer = (text, style) => {
      calls.push({ text, style });
      return nineMmPerChar(text, style);
    };

    const document = makeDocument([
      { id: "blk_h", type: "heading", level: 1, text: "Title" },
      { id: "blk_p", type: "paragraph", text: "Some body text for measurement." },
    ]);
    layoutDocument(document, trackingMeasurer);

    expect(calls.some((call) => call.style === "h1")).toBe(true);
    expect(calls.some((call) => call.style === "body")).toBe(true);
    expect(calls.some((call) => call.text === "Some body text measurement." || call.text.includes("Some body"))).toBe(true);
  });
});
