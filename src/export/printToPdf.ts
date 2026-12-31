import { loadPageFonts } from "@/layout";

/**
 * Browser print-to-PDF adapter.
 *
 * Export uses the browser print dialog on the print surface that renders the
 * same PageModel as the preview. There is no direct PDF writer, no raster
 * fallback and no second layout pass.
 */

type PrintToPdfResult =
  | { status: "started" }
  | { status: "unavailable"; message: string };

type PrintableWindow = { print?: () => void };

type RequestPrintToPdfOptions = {
  /** Root that holds the print surface. Defaults to the current document. */
  root?: ParentNode;
  /** Window whose print dialog opens. Defaults to the current window. */
  printWindow?: PrintableWindow;
  /** Loads the page font before the dialog reads the layout. */
  loadFonts?: () => Promise<void>;
  /** Gives the page a frame to commit any font-driven relayout. */
  waitForNextFrame?: () => Promise<void>;
};

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function countPrintPages(root: ParentNode): number {
  return root.querySelectorAll(".thoth-print-root .thoth-page-surface").length;
}

/**
 * Open the browser print dialog on the print-only page surfaces. The user
 * chooses the browser Save as PDF option. Fonts are loaded and the layout has
 * one frame to settle before printing. No dialog or file is created here.
 */
export async function requestPrintToPdf({
  root = document,
  printWindow = window,
  loadFonts = loadPageFonts,
  waitForNextFrame: waitForFrame = nextAnimationFrame,
}: RequestPrintToPdfOptions = {}): Promise<PrintToPdfResult> {
  if (typeof printWindow.print !== "function") {
    return { status: "unavailable", message: "This browser cannot open the print dialog." };
  }

  await loadFonts().catch(() => undefined);
  await waitForFrame();

  if (countPrintPages(root) === 0) {
    return { status: "unavailable", message: "The pages are not ready yet. Try Export again." };
  }

  printWindow.print();
  return { status: "started" };
}
