import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  A4_PORTRAIT_PAGE_SETTINGS,
  emptyDocumentFixture,
  threePageFixture,
  type CanonicalBlockV1,
  type CanonicalDocumentV1,
  type HeadingBlockV1,
} from "@/document";
import {
  DocumentWorkspaceContext,
  type DocumentWorkspaceValue,
} from "@/contexts/documentWorkspaceContext";
import { layoutDocument, type PageTextStyle, type TextMeasurer } from "@/layout";

vi.mock("@/components/NeuralBrainViewer", () => ({
  default: () => <div data-testid="neural-brain-demo" />,
}));

import DocumentOutline from "./DocumentOutline";
import PagesPanel from "./PagesPanel";

const CHAR_WIDTH_MM: Record<PageTextStyle, number> = {
  h1: 3.8,
  h2: 2.75,
  h3: 2.2,
  body: 1.86,
};

const fixedWidthMeasurer: TextMeasurer = (text, style) => text.length * CHAR_WIDTH_MM[style];
const nineMmPerChar: TextMeasurer = (text) => text.length * 9;

function makeDocument(blocks: CanonicalBlockV1[]): CanonicalDocumentV1 {
  return {
    schemaVersion: 1,
    id: "doc_component_test",
    revision: 0,
    title: "Component test",
    pageSettings: A4_PORTRAIT_PAGE_SETTINGS,
    blocks,
    createdAt: "2026-12-28T09:00:00.000Z",
    updatedAt: "2026-12-28T09:00:00.000Z",
  };
}

function makeWorkspaceValue(
  activeDocument: CanonicalDocumentV1 | null,
  overrides: Partial<DocumentWorkspaceValue> = {},
): DocumentWorkspaceValue {
  return {
    documents: [],
    listStatus: "ready",
    listError: null,
    activeDocument,
    activeDocumentId: activeDocument?.id ?? null,
    sessionId: 1,
    status: "saved",
    statusLabel: activeDocument ? "Saved" : null,
    isDirty: false,
    canSave: false,
    saveMessage: null,
    unsupportedReason: null,
    blockScrollRequest: null,
    refreshDocuments: vi.fn(() => Promise.resolve()),
    createDocument: vi.fn(() => Promise.resolve()),
    openSampleDocument: vi.fn(() => Promise.resolve()),
    openDocumentById: vi.fn(() => Promise.resolve()),
    updateTitle: vi.fn(),
    applyEditorBlocks: vi.fn(),
    reportUnsupportedEditorContent: vi.fn(),
    saveActiveDocument: vi.fn(() => Promise.resolve()),
    createEmptyBlockId: vi.fn(() => "blk_test"),
    requestBlockScroll: vi.fn(),
    ...overrides,
  };
}

function renderWithWorkspace(ui: ReactNode, value: DocumentWorkspaceValue) {
  return render(
    <DocumentWorkspaceContext.Provider value={value}>{ui}</DocumentWorkspaceContext.Provider>,
  );
}

function renderedPageText(container: HTMLElement): string {
  return Array.from(container.querySelectorAll(".thoth-page-line"))
    .map((line) => line.textContent ?? "")
    .join(" ");
}

describe("PagesPanel", () => {
  it("renders every page, line and page number from the shared PageModel", () => {
    const model = layoutDocument(threePageFixture, fixedWidthMeasurer);
    expect(model).toHaveLength(3);

    const { container } = renderWithWorkspace(
      <PagesPanel measureText={fixedWidthMeasurer} />,
      makeWorkspaceValue(threePageFixture),
    );

    const pageElements = Array.from(container.querySelectorAll(".thoth-page-surface"));
    expect(pageElements).toHaveLength(model.length);
    expect(pageElements.map((page) => page.getAttribute("data-page-number"))).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(screen.getByText("3 pages")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();

    pageElements.forEach((pageElement, pageIndex) => {
      const modelPage = model[pageIndex];
      const lineElements = Array.from(pageElement.querySelectorAll(".thoth-page-line"));
      expect(lineElements).toHaveLength(modelPage.lines.length);
      expect(pageElement.querySelectorAll("[data-block-id]")).toHaveLength(modelPage.lines.length);

      lineElements.forEach((lineElement, lineIndex) => {
        const modelLine = modelPage.lines[lineIndex];
        expect(lineElement.textContent).toBe(modelLine.text);
        expect(lineElement.getAttribute("data-block-id")).toBe(modelLine.blockId);
        expect(lineElement.getAttribute("data-line-style")).toBe(modelLine.style);
        expect(lineElement.getAttribute("data-x-mm")).toBe(String(modelLine.xMm));
        expect(lineElement.getAttribute("data-y-mm")).toBe(String(modelLine.yMm));

        const htmlLine = lineElement as HTMLElement;
        expect(htmlLine.style.left).toBe(`${modelLine.xMm}mm`);
        expect(htmlLine.style.top).toBe(`${modelLine.yMm}mm`);
      });

      const footer = pageElement.querySelector(".thoth-page-number");
      expect(footer?.textContent).toBe(String(modelPage.pageNumber));
    });

    const allRenderedText = pageElements.map((page) => renderedPageText(page as HTMLElement)).join(" ");
    expect(allRenderedText).toContain("A field guide to calm document work");
    expect(allRenderedText).toContain("Let a long paragraph continue across pages");
    expect(allRenderedText).toContain("Close with a short checklist");
  });

  it("renders the print surface from the same PageModel pages as the preview", () => {
    const model = layoutDocument(threePageFixture, fixedWidthMeasurer);
    const { container } = renderWithWorkspace(
      <PagesPanel measureText={fixedWidthMeasurer} />,
      makeWorkspaceValue(threePageFixture),
    );

    const previewPages = Array.from(
      container.querySelectorAll("[data-pages-view] .thoth-page-surface"),
    );
    const printRoot = document.querySelector(".thoth-print-root");
    expect(printRoot).not.toBeNull();
    const printPages = Array.from(printRoot!.querySelectorAll(".thoth-page-surface"));

    expect(previewPages).toHaveLength(model.length);
    expect(printPages).toHaveLength(model.length);

    const readPage = (pageElement: Element) => ({
      pageNumber: pageElement.getAttribute("data-page-number"),
      footer: pageElement.querySelector(".thoth-page-number")?.textContent,
      lines: Array.from(pageElement.querySelectorAll(".thoth-page-line")).map((line) => ({
        text: line.textContent,
        blockId: line.getAttribute("data-block-id"),
        style: line.getAttribute("data-line-style"),
        xMm: line.getAttribute("data-x-mm"),
        yMm: line.getAttribute("data-y-mm"),
      })),
    });

    expect(printPages.map(readPage)).toEqual(previewPages.map(readPage));
    printPages.forEach((pageElement) => {
      const htmlPage = pageElement as HTMLElement;
      expect(htmlPage.style.width).toBe("210mm");
      expect(htmlPage.style.height).toBe("297mm");
      const printPage = pageElement.parentElement!;
      expect(printPage.classList.contains("thoth-print-page")).toBe(true);
      expect(printPage.parentElement?.classList.contains("thoth-print-root")).toBe(true);
      expect(printPage.style.transform).toBe("");
    });
  });

  it("shows a blank numbered page for an empty document", () => {
    const { container } = renderWithWorkspace(
      <PagesPanel measureText={fixedWidthMeasurer} />,
      makeWorkspaceValue(emptyDocumentFixture),
    );

    const pageElements = container.querySelectorAll(".thoth-page-surface");
    expect(pageElements).toHaveLength(1);
    expect(pageElements[0].getAttribute("data-page-number")).toBe("1");
    expect(pageElements[0].querySelectorAll(".thoth-page-line")).toHaveLength(0);
    expect(pageElements[0].querySelector(".thoth-page-number")?.textContent).toBe("1");
    expect(screen.getByText("1 page")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
  });

  it("derives page count from layout, not from the heading count", () => {
    const manyHeadings = makeDocument(
      Array.from({ length: 10 }, (_, index) => ({
        id: `blk_h${index + 1}`,
        type: "heading" as const,
        level: 2 as const,
        text: `Heading ${index + 1}`,
      })),
    );

    const first = renderWithWorkspace(
      <>
        <DocumentOutline />
        <PagesPanel measureText={fixedWidthMeasurer} />
      </>,
      makeWorkspaceValue(manyHeadings),
    );

    const outlineNav = screen.getByRole("navigation", { name: "Document outline" });
    expect(within(outlineNav).getAllByRole("button")).toHaveLength(10);
    expect(first.container.querySelectorAll(".thoth-page-surface")).toHaveLength(1);
    expect(screen.getByText("1 page")).toBeInTheDocument();
    first.unmount();

    const longParagraph = Array.from({ length: 240 }, () => "word").join(" ");
    const noHeadings = makeDocument([
      { id: "blk_only_paragraph", type: "paragraph", text: longParagraph },
    ]);
    const second = renderWithWorkspace(
      <>
        <DocumentOutline />
        <PagesPanel measureText={nineMmPerChar} />
      </>,
      makeWorkspaceValue(noHeadings),
    );

    const outlineNavAgain = screen.getByRole("navigation", { name: "Document outline" });
    expect(within(outlineNavAgain).queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByText("No headings yet. Type #, ## or ### followed by a space to add one.")).toBeInTheDocument();
    expect(second.container.querySelectorAll(".thoth-page-surface")).toHaveLength(2);
    expect(screen.getByText("2 pages")).toBeInTheDocument();
  });

  it("keeps Pages and the Neural Brain demo in separate tabs", () => {
    const { container } = renderWithWorkspace(
      <PagesPanel measureText={fixedWidthMeasurer} />,
      makeWorkspaceValue(threePageFixture),
    );

    expect(container.querySelectorAll(".thoth-page-surface")).toHaveLength(3);
    expect(screen.queryByTestId("neural-brain-demo")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Neural Brain" }));
    expect(screen.getByTestId("neural-brain-demo")).toBeInTheDocument();
    expect(container.querySelectorAll(".thoth-page-surface")).toHaveLength(0);

    fireEvent.click(screen.getByRole("tab", { name: "Pages" }));
    expect(container.querySelectorAll(".thoth-page-surface")).toHaveLength(3);
    expect(screen.queryByTestId("neural-brain-demo")).not.toBeInTheDocument();
  });

  it("shows an empty state when no document is open", () => {
    const { container } = renderWithWorkspace(
      <PagesPanel measureText={fixedWidthMeasurer} />,
      makeWorkspaceValue(null),
    );

    expect(container.querySelectorAll(".thoth-page-surface")).toHaveLength(0);
    expect(screen.getByText("No document is open. Create one to see its pages.")).toBeInTheDocument();
  });
});

describe("DocumentOutline", () => {
  it("lists headings in reading order and requests navigation to the clicked heading", () => {
    const requestBlockScroll = vi.fn();
    renderWithWorkspace(
      <DocumentOutline />,
      makeWorkspaceValue(threePageFixture, { requestBlockScroll }),
    );

    const nav = screen.getByRole("navigation", { name: "Document outline" });
    const buttons = within(nav).getAllByRole("button");
    const expectedHeadings = threePageFixture.blocks.filter(
      (block): block is HeadingBlockV1 => block.type === "heading",
    );

    expect(buttons).toHaveLength(expectedHeadings.length);
    expect(buttons.map((button) => button.textContent)).toEqual(
      expectedHeadings.map((heading) => heading.text),
    );

    fireEvent.click(buttons[3]);
    expect(requestBlockScroll).toHaveBeenCalledTimes(1);
    expect(requestBlockScroll).toHaveBeenCalledWith(expectedHeadings[3].id);
  });

  it("labels an empty heading so it can still be reached", () => {
    const requestBlockScroll = vi.fn();
    const document = makeDocument([
      { id: "blk_empty_heading", type: "heading", level: 1, text: "  " },
    ]);

    renderWithWorkspace(
      <DocumentOutline />,
      makeWorkspaceValue(document, { requestBlockScroll }),
    );

    const button = screen.getByRole("button", { name: "Empty heading" });
    fireEvent.click(button);
    expect(requestBlockScroll).toHaveBeenCalledWith("blk_empty_heading");
  });

  it("shows empty states when no document is open or there are no headings", () => {
    const noDocument = renderWithWorkspace(<DocumentOutline />, makeWorkspaceValue(null));
    expect(screen.getByText("No document is open.")).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Document outline" })).queryAllByRole("button"),
    ).toHaveLength(0);
    noDocument.unmount();

    const paragraphOnly = makeDocument([
      { id: "blk_paragraph", type: "paragraph", text: "Just a paragraph." },
    ]);
    renderWithWorkspace(<DocumentOutline />, makeWorkspaceValue(paragraphOnly));
    expect(
      screen.getByText("No headings yet. Type #, ## or ### followed by a space to add one."),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Document outline" })).queryAllByRole("button"),
    ).toHaveLength(0);
  });
});
