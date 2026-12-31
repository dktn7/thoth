import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { threePageFixture, type CanonicalDocumentV1 } from "@/document";
import {
  DocumentWorkspaceContext,
  type DocumentWorkspaceValue,
} from "@/contexts/documentWorkspaceContext";
import { DocumentWorkspaceProvider } from "@/contexts/DocumentWorkspaceProvider";
import { LocalStorageDocumentStore, type StorageLike } from "@/persistence";
import type { PageTextStyle, TextMeasurer } from "@/layout";

vi.mock("@/components/NeuralBrainViewer", () => ({
  default: () => <div data-testid="neural-brain-demo" />,
}));

import DocumentList from "./DocumentList";
import PagesPanel from "./PagesPanel";
import ThothHeader from "./ThothHeader";

const CHAR_WIDTH_MM: Record<PageTextStyle, number> = {
  h1: 3.8,
  h2: 2.75,
  h3: 2.2,
  body: 1.86,
};
const fixedWidthMeasurer: TextMeasurer = (text, style) => text.length * CHAR_WIDTH_MM[style];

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

function createMemoryStorage(): StorageLike & { keys: () => string[] } {
  const entries = new Map<string, string>();
  return {
    get length() {
      return entries.size;
    },
    key: (index: number) => Array.from(entries.keys())[index] ?? null,
    getItem: (key: string) => (entries.has(key) ? entries.get(key)! : null),
    setItem: (key: string, value: string) => {
      entries.set(key, String(value));
    },
    keys: () => Array.from(entries.keys()),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Export action", () => {
  it("is disabled with an honest reason when no document is open or content is unsupported", () => {
    const noDocument = renderWithWorkspace(<ThothHeader />, makeWorkspaceValue(null));
    const disabledNoDoc = screen.getByRole("button", { name: "Export" });
    expect(disabledNoDoc).toBeDisabled();
    expect(disabledNoDoc).toHaveAttribute("title", "No document is open");
    noDocument.unmount();

    renderWithWorkspace(
      <ThothHeader />,
      makeWorkspaceValue(threePageFixture, { unsupportedReason: "Nested block" }),
    );
    const disabledUnsupported = screen.getByRole("button", { name: "Export" });
    expect(disabledUnsupported).toBeDisabled();
    expect(disabledUnsupported).toHaveAttribute(
      "title",
      "Remove unsupported content before you export",
    );
  });

  it("reports when the browser cannot open the print dialog", async () => {
    vi.stubGlobal("print", undefined);
    renderWithWorkspace(<ThothHeader />, makeWorkspaceValue(threePageFixture));

    const exportButton = screen.getByRole("button", { name: "Export" });
    expect(exportButton).toBeEnabled();
    fireEvent.click(exportButton);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This browser cannot open the print dialog.",
    );
  });

  it("opens the print dialog once when pages are ready", async () => {
    const print = vi.fn();
    vi.stubGlobal("print", print);

    renderWithWorkspace(
      <>
        <ThothHeader />
        <PagesPanel measureText={fixedWidthMeasurer} />
      </>,
      makeWorkspaceValue(threePageFixture),
    );

    fireEvent.click(screen.getByRole("button", { name: "Export" }));

    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("Sample document control", () => {
  it("asks the workspace to open the three-page sample", () => {
    const openSampleDocument = vi.fn(() => Promise.resolve());
    renderWithWorkspace(<DocumentList />, makeWorkspaceValue(null, { openSampleDocument }));

    fireEvent.click(screen.getByRole("button", { name: "Open three-page sample" }));
    expect(openSampleDocument).toHaveBeenCalledTimes(1);
  });

  it("stores the three-page fixture once and reopens the same saved copy", async () => {
    const storage = createMemoryStorage();
    const store = new LocalStorageDocumentStore({ storage });

    render(
      <DocumentWorkspaceProvider store={store}>
        <DocumentList />
      </DocumentWorkspaceProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open three-page sample" }));
    await waitFor(() => {
      expect(screen.getByTitle(threePageFixture.title)).toHaveAttribute("aria-current", "true");
    });
    const saved = await store.load(threePageFixture.id);
    expect(saved?.blocks).toHaveLength(threePageFixture.blocks.length);
    expect(storage.keys()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Open three-page sample" }));
    await waitFor(() => {
      expect(screen.getByTitle(threePageFixture.title)).toHaveAttribute("aria-current", "true");
    });
    expect(storage.keys()).toHaveLength(1);
  });
});
