import {
  PAGE_FONT_FAMILY,
  PAGE_STYLE_SPECS,
  type PageTextStyle,
  type TextMeasurer,
} from "./pageModel";

/**
 * Browser adapter for text measurement.
 *
 * It measures with the same bundled font family, weights and sizes that
 * PageSurface renders, using a canvas for text advances. The pure layout model
 * receives the resulting function and never calls browser APIs itself.
 */

const CSS_PX_PER_MM = 96 / 25.4;
const CSS_PX_PER_PT = 96 / 72;

export type BrowserTextMeasurer =
  | { status: "ok"; measureText: TextMeasurer }
  | { status: "unavailable" };

const STYLES = Object.keys(PAGE_STYLE_SPECS) as PageTextStyle[];

function canvasFontForStyle(style: PageTextStyle): string {
  const spec = PAGE_STYLE_SPECS[style];
  return `${spec.fontWeight} ${spec.fontSizePt * CSS_PX_PER_PT}px "${PAGE_FONT_FAMILY}", sans-serif`;
}

export function createBrowserTextMeasurer(doc: Document = document): BrowserTextMeasurer {
  const canvas = doc.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    return { status: "unavailable" };
  }

  const fonts = new Map<PageTextStyle, string>();
  for (const style of STYLES) {
    fonts.set(style, canvasFontForStyle(style));
  }

  return {
    status: "ok",
    measureText: (text, style) => {
      context.font = fonts.get(style) ?? "";
      return context.measureText(text).width / CSS_PX_PER_MM;
    },
  };
}

/** Wait for the bundled page font so measurement uses the rendered metrics. */
export async function loadPageFonts(doc: Document = document): Promise<void> {
  const fontSet = doc.fonts;
  if (!fontSet) {
    return;
  }
  const weights = Array.from(
    new Set(STYLES.map((style) => PAGE_STYLE_SPECS[style].fontWeight)),
  );
  await Promise.all(weights.map((weight) => fontSet.load(`${weight} 16px "${PAGE_FONT_FAMILY}"`)));
  await fontSet.ready;
}
