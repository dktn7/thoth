import { afterEach, describe, expect, it, vi } from "vitest";
import { requestPrintToPdf } from "./printToPdf";

function makePrintRoot(pageCount: number): HTMLElement {
  const root = document.createElement("div");
  root.className = "thoth-print-root";
  for (let index = 0; index < pageCount; index += 1) {
    const page = document.createElement("div");
    page.className = "thoth-print-page";
    const surface = document.createElement("div");
    surface.className = "thoth-page-surface";
    page.appendChild(surface);
    root.appendChild(page);
  }
  document.body.appendChild(root);
  return root;
}

afterEach(() => {
  document.querySelectorAll(".thoth-print-root").forEach((node) => node.remove());
});

describe("requestPrintToPdf", () => {
  it("loads fonts, waits a frame, then opens the print dialog on rendered pages", async () => {
    const root = makePrintRoot(3);
    const events: string[] = [];
    const print = vi.fn(() => {
      events.push("print");
    });

    const result = await requestPrintToPdf({
      root,
      printWindow: { print },
      loadFonts: async () => {
        events.push("fonts");
      },
      waitForNextFrame: async () => {
        events.push("frame");
      },
    });

    expect(result).toEqual({ status: "started" });
    expect(events).toEqual(["fonts", "frame", "print"]);
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("reports when the browser has no print dialog and does not throw", async () => {
    const root = makePrintRoot(1);
    const loadFonts = vi.fn(async () => undefined);
    const waitForNextFrame = vi.fn(async () => undefined);

    const result = await requestPrintToPdf({
      root,
      printWindow: {},
      loadFonts,
      waitForNextFrame,
    });

    expect(result).toEqual({
      status: "unavailable",
      message: "This browser cannot open the print dialog.",
    });
    expect(loadFonts).not.toHaveBeenCalled();
    expect(waitForNextFrame).not.toHaveBeenCalled();
  });

  it("does not open the dialog when only preview pages or no print pages exist", async () => {
    const previewOnly = document.createElement("div");
    previewOnly.className = "thoth-page-surface";
    document.body.appendChild(previewOnly);
    const print = vi.fn();

    const result = await requestPrintToPdf({
      root: document,
      printWindow: { print },
      loadFonts: async () => undefined,
      waitForNextFrame: async () => undefined,
    });
    previewOnly.remove();

    expect(result).toEqual({
      status: "unavailable",
      message: "The pages are not ready yet. Try Export again.",
    });
    expect(print).not.toHaveBeenCalled();
  });

  it("still opens the dialog when loading the page font fails", async () => {
    const root = makePrintRoot(1);
    const print = vi.fn();

    const result = await requestPrintToPdf({
      root,
      printWindow: { print },
      loadFonts: async () => {
        throw new Error("font failed");
      },
      waitForNextFrame: async () => undefined,
    });

    expect(result).toEqual({ status: "started" });
    expect(print).toHaveBeenCalledTimes(1);
  });
});
