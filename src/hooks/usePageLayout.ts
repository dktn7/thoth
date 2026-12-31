import { useEffect, useMemo, useState } from "react";
import type { CanonicalDocumentV1 } from "@/document";
import {
  createBrowserTextMeasurer,
  layoutDocument,
  loadPageFonts,
  type BrowserTextMeasurer,
  type PageModel,
  type TextMeasurer,
} from "@/layout";

export type PageLayoutState = {
  pages: PageModel[];
  error: string | null;
};

/**
 * Compute real pages for the active canonical document.
 *
 * Components and tests can inject a deterministic measurer. Otherwise the
 * browser adapter measures with the bundled page font, and the layout is
 * recomputed once that font finishes loading.
 */
export function usePageLayout(
  activeDocument: CanonicalDocumentV1 | null,
  measureTextOverride?: TextMeasurer,
): PageLayoutState {
  const [browserMeasurer, setBrowserMeasurer] = useState<BrowserTextMeasurer | null>(() =>
    measureTextOverride ? null : createBrowserTextMeasurer(),
  );

  useEffect(() => {
    if (measureTextOverride) {
      return;
    }
    let cancelled = false;
    void loadPageFonts()
      .then(() => {
        if (!cancelled) {
          setBrowserMeasurer(createBrowserTextMeasurer());
        }
      })
      .catch(() => {
        // Keep the fallback measurement; the page renders with the same
        // font stack, so preview and print still share one layout pass.
      });
    return () => {
      cancelled = true;
    };
  }, [measureTextOverride]);

  const measurer: TextMeasurer | null =
    measureTextOverride ??
    (browserMeasurer && browserMeasurer.status === "ok" ? browserMeasurer.measureText : null);

  const pages = useMemo(
    () => (activeDocument && measurer ? layoutDocument(activeDocument, measurer) : []),
    [activeDocument, measurer],
  );

  const error =
    !measureTextOverride && browserMeasurer?.status === "unavailable"
      ? "Page preview is not available in this browser."
      : null;

  return { pages, error };
}
