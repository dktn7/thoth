import type { CanonicalBlockV1, CanonicalDocumentV1 } from "@/document";

/**
 * Pure page layout model for the first slice.
 *
 * This module converts a canonical document into A4 page and line boxes with
 * page numbers. It is pure data and arithmetic: it does not import React, DOM,
 * editor, storage or print code. The text-measurement function is injected so
 * the layout is deterministic in tests and uses real font metrics on screen.
 */

export const PAGE_WIDTH_MM = 210 as const;
export const PAGE_HEIGHT_MM = 297 as const;

export const PAGE_FONT_FAMILY = "Inter";

export type PageTextStyle = "h1" | "h2" | "h3" | "body";

export type PageLine = {
  blockId: string;
  text: string;
  style: PageTextStyle;
  xMm: number;
  yMm: number;
};

export type PageModel = {
  pageNumber: number;
  widthMm: 210;
  heightMm: 297;
  lines: PageLine[];
};

/** Width in millimetres of `text` rendered in `style`. */
export type TextMeasurer = (text: string, style: PageTextStyle) => number;

export type PageStyleSpec = {
  fontSizePt: number;
  fontWeight: 400 | 500 | 600 | 700;
  lineHeightMm: number;
  spaceBeforeMm: number;
};

/**
 * Fixed type scale and vertical rhythm for the slice. All page text uses one
 * font family (Inter, bundled with the application) and these sizes.
 */
export const PAGE_STYLE_SPECS: Record<PageTextStyle, PageStyleSpec> = {
  h1: { fontSizePt: 20, fontWeight: 700, lineHeightMm: 9.2, spaceBeforeMm: 6 },
  h2: { fontSizePt: 14, fontWeight: 700, lineHeightMm: 6.6, spaceBeforeMm: 4.5 },
  h3: { fontSizePt: 12, fontWeight: 600, lineHeightMm: 5.7, spaceBeforeMm: 3.5 },
  body: { fontSizePt: 10.5, fontWeight: 400, lineHeightMm: 5.1, spaceBeforeMm: 2.2 },
};

/** Footer page number geometry. The number is centred by the page renderer. */
export const PAGE_NUMBER_SPEC = {
  fontSizePt: 9,
  lineHeightMm: 4,
  topMm: 285,
} as const;

const MM_PER_PT = 25.4 / 72;
const EPSILON_MM = 0.001;

export function ptToMm(pt: number): number {
  return pt * MM_PER_PT;
}

export function pageStyleFontSizeMm(style: PageTextStyle): number {
  return ptToMm(PAGE_STYLE_SPECS[style].fontSizePt);
}

function styleForBlock(block: CanonicalBlockV1): PageTextStyle {
  if (block.type !== "heading") {
    return "body";
  }
  if (block.level === 1) {
    return "h1";
  }
  if (block.level === 2) {
    return "h2";
  }
  return "h3";
}

function roundMm(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Greedy word wrap within `contentWidthMm`. Whitespace runs collapse to one
 * space and block edges are trimmed for line boxes, as on screen. A word wider
 * than the content width is broken by characters so no text is dropped.
 */
function wrapBlockText(
  text: string,
  style: PageTextStyle,
  contentWidthMm: number,
  measureText: TextMeasurer,
): string[] {
  const words = text.trim().split(/\s+/).filter((word) => word.length > 0);
  if (words.length === 0) {
    return [""];
  }

  const fits = (value: string) => measureText(value, style) <= contentWidthMm + EPSILON_MM;

  const breakLongWord = (word: string, lines: string[]): string => {
    let chunk = "";
    for (const character of Array.from(word)) {
      const candidate = `${chunk}${character}`;
      if (chunk.length > 0 && !fits(candidate)) {
        lines.push(chunk);
        chunk = character;
      } else {
        chunk = candidate;
      }
    }
    return chunk;
  };

  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    if (line.length === 0) {
      line = fits(word) ? word : breakLongWord(word, lines);
      continue;
    }

    const candidate = `${line} ${word}`;
    if (fits(candidate)) {
      line = candidate;
      continue;
    }

    lines.push(line);
    line = fits(word) ? word : breakLongWord(word, lines);
  }

  if (line.length > 0) {
    lines.push(line);
  }
  return lines.length > 0 ? lines : [""];
}

type WrappedBlock = {
  blockId: string;
  style: PageTextStyle;
  lines: string[];
  lineHeightMm: number;
  spaceBeforeMm: number;
};

function isHeadingStyle(style: PageTextStyle): boolean {
  return style !== "body";
}

/**
 * Height needed to keep a run of consecutive headings with the first line of
 * the first following non-heading block. The heading's own space-before is
 * not included; the caller handles the gap before the heading.
 */
function headingRunHeight(blocks: WrappedBlock[], startIndex: number): number {
  let total = 0;
  let index = startIndex;
  while (index < blocks.length && isHeadingStyle(blocks[index].style)) {
    if (index > startIndex) {
      total += blocks[index].spaceBeforeMm;
    }
    total += blocks[index].lines.length * blocks[index].lineHeightMm;
    index += 1;
  }
  const next = blocks[index];
  if (next) {
    total += next.spaceBeforeMm + next.lineHeightMm;
  }
  return total;
}

/**
 * Lay out a canonical document on A4 portrait pages.
 *
 * Rules:
 * - Use the document's fixed margins (20 mm in this slice) and one type scale.
 * - Wrap each block into lines, then fill pages line by line. A long paragraph
 *   continues on the next page without clipping or shrinking.
 * - Keep a heading (and any run of consecutive headings) on the same page as
 *   the first line of the following block.
 * - Always return at least one page. Page numbers start at 1.
 *
 * Text lines depend only on blocks before them, so editing an unrelated later
 * block does not move earlier lines.
 */
export function layoutDocument(
  document: CanonicalDocumentV1,
  measureText: TextMeasurer,
): PageModel[] {
  const margin = document.pageSettings.marginMm;
  const contentLeftMm = margin.left;
  const contentTopMm = margin.top;
  const contentRightMm = PAGE_WIDTH_MM - margin.right;
  const contentBottomMm = PAGE_HEIGHT_MM - margin.bottom;
  const contentWidthMm = contentRightMm - contentLeftMm;
  const contentHeightMm = contentBottomMm - contentTopMm;

  const blocks: WrappedBlock[] = document.blocks.map((block) => {
    const style = styleForBlock(block);
    const spec = PAGE_STYLE_SPECS[style];
    return {
      blockId: block.id,
      style,
      lines: wrapBlockText(block.text, style, contentWidthMm, measureText),
      lineHeightMm: spec.lineHeightMm,
      spaceBeforeMm: spec.spaceBeforeMm,
    };
  });

  const pages: PageModel[] = [];
  let pageNumber = 1;
  let lines: PageLine[] = [];
  let cursorY = contentTopMm;
  let pageHasContent = false;

  const finishPage = () => {
    pages.push({ pageNumber, widthMm: PAGE_WIDTH_MM, heightMm: PAGE_HEIGHT_MM, lines });
    pageNumber += 1;
    lines = [];
    cursorY = contentTopMm;
    pageHasContent = false;
  };

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    let gapBeforeMm = pageHasContent ? block.spaceBeforeMm : 0;

    if (isHeadingStyle(block.style) && pageHasContent) {
      const runHeight = headingRunHeight(blocks, index);
      if (
        cursorY + gapBeforeMm + runHeight > contentBottomMm + EPSILON_MM &&
        runHeight <= contentHeightMm + EPSILON_MM
      ) {
        finishPage();
        gapBeforeMm = 0;
      }
    }

    cursorY += gapBeforeMm;

    for (let lineIndex = 0; lineIndex < block.lines.length; lineIndex += 1) {
      if (cursorY + block.lineHeightMm > contentBottomMm + EPSILON_MM && pageHasContent) {
        finishPage();
      }
      lines.push({
        blockId: block.blockId,
        text: block.lines[lineIndex],
        style: block.style,
        xMm: roundMm(contentLeftMm),
        yMm: roundMm(cursorY),
      });
      cursorY += block.lineHeightMm;
      pageHasContent = true;
    }
  }

  finishPage();
  return pages;
}
