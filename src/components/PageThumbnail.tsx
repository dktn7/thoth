import { useEffect, useRef, useState } from "react";
import PageSurface from "@/components/PageSurface";
import { PAGE_WIDTH_MM, type PageModel } from "@/layout";

const CSS_PX_PER_MM = 96 / 25.4;
const PAGE_WIDTH_PX = PAGE_WIDTH_MM * CSS_PX_PER_MM;

/**
 * Scaled-down view of the actual PageSurface. It has no layout logic of its
 * own: it only scales the A4 surface to fit the width around it.
 */
const PageThumbnail = ({ page }: { page: PageModel }) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) {
      return;
    }
    const update = () => {
      setScale(frame.clientWidth > 0 ? frame.clientWidth / PAGE_WIDTH_PX : 0);
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={frameRef}
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: `${page.widthMm} / ${page.heightMm}` }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `scale(${scale})` }}
      >
        <PageSurface page={page} />
      </div>
    </div>
  );
};

export default PageThumbnail;
