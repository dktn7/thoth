import "@blocknote/core/fonts/inter.css";
import { useState } from "react";
import { createPortal } from "react-dom";
import NeuralBrainViewer from "@/components/NeuralBrainViewer";
import PageThumbnail from "@/components/PageThumbnail";
import PrintSurface from "@/components/PrintSurface";
import { useDocumentWorkspace } from "@/contexts/documentWorkspaceContext";
import { usePageLayout } from "@/hooks/usePageLayout";
import type { TextMeasurer } from "@/layout";

type PanelTab = "pages" | "brain";

export type PagesPanelProps = {
  /** Optional deterministic measurer for component tests. */
  measureText?: TextMeasurer;
};

/**
 * Right-hand preview panel: the real Pages view (one PageSurface per
 * PageModel page) and, in a separate tab, the unchanged Neural Brain demo.
 */
const PagesPanel = ({ measureText }: PagesPanelProps = {}) => {
  const { activeDocument } = useDocumentWorkspace();
  const [tab, setTab] = useState<PanelTab>("pages");
  const { pages, error } = usePageLayout(activeDocument, measureText);

  const pageCountLabel = pages.length === 1 ? "1 page" : `${pages.length} pages`;

  return (
    <div className="h-full flex flex-col glass-panel">
      <div
        role="tablist"
        aria-label="Preview panels"
        className="px-2 pt-1.5 border-b flex items-center gap-1"
      >
        <button
          type="button"
          role="tab"
          id="thoth-tab-pages"
          aria-selected={tab === "pages"}
          aria-controls="thoth-tabpanel-pages"
          onClick={() => setTab("pages")}
          className={`px-2 py-1.5 text-[11px] font-semibold uppercase tracking-widest border-b-2 transition-colors ${
            tab === "pages"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Pages
        </button>
        <button
          type="button"
          role="tab"
          id="thoth-tab-brain"
          aria-selected={tab === "brain"}
          aria-controls="thoth-tabpanel-brain"
          onClick={() => setTab("brain")}
          className={`px-2 py-1.5 text-[11px] font-semibold uppercase tracking-widest border-b-2 transition-colors ${
            tab === "brain"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Neural Brain
        </button>
        {tab === "pages" && pages.length > 0 && (
          <span className="ml-auto pr-1 text-[10px] text-muted-foreground">{pageCountLabel}</span>
        )}
      </div>

      {tab === "pages" && (
        <div
          role="tabpanel"
          id="thoth-tabpanel-pages"
          aria-labelledby="thoth-tab-pages"
          className="flex-1 min-h-0 overflow-y-auto bg-muted/30 p-3"
        >
          {error && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          )}
          {!error && !activeDocument && (
            <p className="px-2 py-4 text-center text-xs text-muted-foreground">
              No document is open. Create one to see its pages.
            </p>
          )}
          {!error && activeDocument && (
            <div className="space-y-4" data-pages-view="true">
              {pages.map((page) => (
                <figure key={page.pageNumber} className="mx-auto w-full max-w-[340px]">
                  <div className="rounded-sm border border-border/70 shadow-[0_1px_4px_hsl(0_0%_0%/0.12)] overflow-hidden bg-white">
                    <PageThumbnail page={page} />
                  </div>
                  <figcaption className="mt-1 text-center text-[10px] text-muted-foreground">
                    Page {page.pageNumber} of {pages.length}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "brain" && (
        <div
          role="tabpanel"
          id="thoth-tabpanel-brain"
          aria-labelledby="thoth-tab-brain"
          className="flex-1 min-h-0"
        >
          <NeuralBrainViewer />
        </div>
      )}

      {/* Same PageModel pages as the preview, at full A4 size, for print only. */}
      {createPortal(<PrintSurface pages={pages} />, document.body)}
    </div>
  );
};

export default PagesPanel;
