import PageSurface from "@/components/PageSurface";
import type { PageModel } from "@/layout";

/**
 * Print-only rendering of the same PageModel pages as the Pages preview.
 * PagesPanel portals this surface to document.body so it sits outside the app
 * shell. Screen CSS hides it; print CSS shows only these full-size A4 pages.
 */
const PrintSurface = ({ pages }: { pages: PageModel[] }) => (
  <div className="thoth-print-root">
    {pages.map((page) => (
      <div key={page.pageNumber} className="thoth-print-page">
        <PageSurface page={page} />
      </div>
    ))}
  </div>
);

export default PrintSurface;
