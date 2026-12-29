import {
  PAGE_NUMBER_SPEC,
  PAGE_STYLE_SPECS,
  pageStyleFontSizeMm,
  ptToMm,
  type PageModel,
} from "@/layout";

/**
 * Render one PageModel page on a fixed 210 × 297 mm A4 surface. Every line is
 * placed in millimetres from the model, using the shared type scale. Preview
 * wraps this surface in a transform scale; print (S5) uses it at full size.
 */
const PageSurface = ({ page }: { page: PageModel }) => {
  return (
    <div
      className="thoth-page-surface"
      data-page-number={page.pageNumber}
      data-page-width-mm={page.widthMm}
      data-page-height-mm={page.heightMm}
      style={{ width: `${page.widthMm}mm`, height: `${page.heightMm}mm` }}
    >
      {page.lines.map((line, index) => {
        const spec = PAGE_STYLE_SPECS[line.style];
        return (
          <div
            key={`${line.blockId}-${index}`}
            className={`thoth-page-line thoth-page-line--${line.style}`}
            data-block-id={line.blockId}
            data-line-style={line.style}
            data-x-mm={line.xMm}
            data-y-mm={line.yMm}
            style={{
              left: `${line.xMm}mm`,
              top: `${line.yMm}mm`,
              fontSize: `${pageStyleFontSizeMm(line.style)}mm`,
              lineHeight: `${spec.lineHeightMm}mm`,
              height: `${spec.lineHeightMm}mm`,
              fontWeight: spec.fontWeight,
            }}
          >
            {line.text}
          </div>
        );
      })}
      <div
        className="thoth-page-number"
        data-page-number-footer={page.pageNumber}
        style={{
          top: `${PAGE_NUMBER_SPEC.topMm}mm`,
          fontSize: `${ptToMm(PAGE_NUMBER_SPEC.fontSizePt)}mm`,
          lineHeight: `${PAGE_NUMBER_SPEC.lineHeightMm}mm`,
          height: `${PAGE_NUMBER_SPEC.lineHeightMm}mm`,
        }}
      >
        {page.pageNumber}
      </div>
    </div>
  );
};

export default PageSurface;
