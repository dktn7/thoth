import { Link } from "react-router-dom";
import thothLogo from "@/assets/thoth-logo.jpg";
import PageThumbnail from "@/components/PageThumbnail";
import { A4_PORTRAIT_PAGE_SETTINGS, type CanonicalDocumentV1 } from "@/document";
import { usePageLayout } from "@/hooks/usePageLayout";
import "./styleReference.css";

/**
 * Reference board for the recorded THOTH palette and tone and for the current
 * prototype page preview. It is documentation, not an approved design or a
 * new set of brand tokens. The page preview uses the real PageSurface and page
 * model so the board shows the current renderer.
 */

const palette = [
  { name: "Navy", hex: "#101D33", role: "Dark theme base", ink: "#F5F6F2" },
  { name: "Forest Teal", hex: "#123D32", role: "Forest depth", ink: "#F5F6F2" },
  { name: "Deep Forest", hex: "#0B302B", role: "Deep forest tone", ink: "#F5F6F2" },
  { name: "Paper", hex: "#F5F6F2", role: "Light surface", ink: "#101D33" },
  { name: "Mist Teal", hex: "#DDECE6", role: "Light surface", ink: "#101D33" },
];

const toneWords = ["Intelligent", "Precise", "Editorial", "Professional", "Modern"];

const previewDocument: CanonicalDocumentV1 = {
  schemaVersion: 1,
  id: "doc_style_reference",
  revision: 0,
  title: "A clear page starts here",
  pageSettings: A4_PORTRAIT_PAGE_SETTINGS,
  blocks: [
    {
      id: "blk_4a1c7e20",
      type: "heading",
      level: 1,
      text: "A clear page starts here",
    },
    {
      id: "blk_71f3b905",
      type: "paragraph",
      text: "This sample uses the current page preview. THOTH wraps the text, sets the margins and adds the page number from one shared page model.",
    },
    {
      id: "blk_c62d8a14",
      type: "heading",
      level: 2,
      text: "The preview shows a real page",
    },
    {
      id: "blk_1b8e4f73",
      type: "paragraph",
      text: "The page is A4 portrait with 20 mm margins. Headings and paragraphs use the Inter type scale. The same page is sent to print, so the screen and the PDF start from one source.",
    },
    {
      id: "blk_9d05c2a8",
      type: "heading",
      level: 3,
      text: "Keep the type readable",
    },
    {
      id: "blk_3f6a17c9",
      type: "paragraph",
      text: "Body text stays at 10.5 pt with an even line height. Headings stay with the text that follows. A long paragraph moves to the next page without cutting a line.",
    },
    {
      id: "blk_e8025d61",
      type: "heading",
      level: 2,
      text: "Check the result",
    },
    {
      id: "blk_6c49b0f2",
      type: "paragraph",
      text: "Check the page count, the margins and the page number. Check that no heading sits alone at the foot of a page. Check that the printed PDF shows the same words and line breaks.",
    },
  ],
  createdAt: "2026-12-31T09:00:00.000Z",
  updatedAt: "2026-12-31T09:00:00.000Z",
};

const StyleReference = () => {
  const { pages, error } = usePageLayout(previewDocument);
  const firstPage = pages[0];

  return (
    <div className="style-reference">
      <div className="sr-notice" role="note" aria-label="Reference status">
        <span className="sr-notice-tag">Reference only</span>
        <span>
          This page is not an approved design. It records reference values and the current
          prototype look.
        </span>
      </div>

      <header className="sr-hero">
        <div className="sr-wrap sr-hero-inner">
          <div className="sr-hero-top">
            <div className="sr-brand">
              <span className="sr-logo-tile">
                <img src={thothLogo} alt="THOTH ibis mark" className="sr-logo" />
              </span>
              <span className="sr-brand-name">THOTH</span>
              <span className="sr-brand-label">Style reference</span>
            </div>
            <Link to="/" className="sr-back-link">
              Back to workspace
            </Link>
          </div>

          <p className="sr-eyebrow sr-eyebrow-light">Recorded identity · current prototype</p>
          <h1 className="sr-hero-title">
            Palette, tone and the
            <br />
            current page preview.
          </h1>
          <p className="sr-hero-lead">
            Recorded colour and tone notes sit beside the page preview the app renders today. Use
            this page as a reference, not as a final style guide.
          </p>
        </div>
      </header>

      <main className="sr-wrap sr-main">
        <section aria-labelledby="sr-palette-title" className="sr-section">
          <p className="sr-eyebrow">01 · Recorded palette</p>
          <div className="sr-section-head">
            <h2 id="sr-palette-title" className="sr-section-title">
              Five reference colours.
            </h2>
            <p className="sr-section-lead">
              Recovered from the Canva Design Correction on 26 November 2026. These are reference
              values, not a complete token system.
            </p>
          </div>

          <ul className="sr-palette-grid">
            {palette.map((colour) => (
              <li key={colour.hex} className="sr-swatch-card">
                <div
                  className="sr-swatch"
                  style={{ backgroundColor: colour.hex, color: colour.ink }}
                >
                  <span className="sr-swatch-name">{colour.name}</span>
                  <span className="sr-swatch-hex">{colour.hex}</span>
                </div>
                <div className="sr-swatch-meta">
                  <span className="sr-swatch-role">{colour.role}</span>
                  <span className="sr-swatch-tag">Reference value</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="sr-note-row">
            <p className="sr-note">
              <strong>Dark theme:</strong> a continuous navy-led blend with forest depth. It is not
              a hard green sidebar.
            </p>
            <p className="sr-note">
              <strong>Accent roles:</strong> cyan marks interaction. Lime marks discovery, and is
              used sparingly. Green is reserved for meaningful save and success contrast.
            </p>
          </div>
        </section>

        <section aria-labelledby="sr-tone-title" className="sr-section sr-section-tone">
          <p className="sr-eyebrow">02 · Recorded tone</p>
          <div className="sr-section-head">
            <h2 id="sr-tone-title" className="sr-section-title">
              Intelligent. Precise. Editorial.
            </h2>
            <p className="sr-section-lead">
              The recorded brand tone: intelligent, precise, editorial, professional and modern.
              Egyptian influence stays restrained and purposeful.
            </p>
          </div>

          <div className="sr-tone-grid">
            <div className="sr-tone-words" aria-label="Recorded tone words">
              {toneWords.map((word, index) => (
                <span key={word} className="sr-tone-word">
                  <span className="sr-tone-index">{String(index + 1).padStart(2, "0")}</span>
                  {word}
                </span>
              ))}
            </div>

            <div className="sr-tone-panels">
              <blockquote className="sr-quote">
                <span className="sr-panel-label">Recorded tagline · Canva Brand Guidelines v1</span>
                <p>Create. Connect. Explore.</p>
              </blockquote>
              <div className="sr-direction-grid">
                <div className="sr-panel sr-panel-use">
                  <span className="sr-panel-label">Keep</span>
                  <ul>
                    <li>Navy and forest green, blended with depth.</li>
                    <li>Intentional light and dark contrast.</li>
                    <li>Restrained, purposeful Egyptian influence.</li>
                    <li>The original ibis mark, separate from Seshat.</li>
                  </ul>
                </div>
                <div className="sr-panel sr-panel-avoid">
                  <span className="sr-panel-label">Avoid</span>
                  <ul>
                    <li>Mystical, crowded or gimmicky decoration.</li>
                    <li>A hard green sidebar.</li>
                    <li>Lime used as a general accent.</li>
                    <li>Green used outside save and success.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="sr-preview-title" className="sr-section">
          <p className="sr-eyebrow">03 · Current page preview style</p>
          <div className="sr-section-head">
            <h2 id="sr-preview-title" className="sr-section-title">
              The prototype preview today.
            </h2>
            <p className="sr-section-lead">
              This page is drawn by the same <code>PageSurface</code> component that feeds
              print-to-PDF. It shows the current prototype style, not a final design.
            </p>
          </div>

          <div className="sr-preview-grid">
            <figure className="sr-preview-stage">
              <div className="sr-preview-tabs" aria-hidden="true">
                <span className="sr-preview-tab sr-preview-tab-active">Pages</span>
                <span className="sr-preview-tab">Neural Brain</span>
                <span className="sr-preview-count">{pages.length} page</span>
              </div>
              <div className="sr-preview-body">
                {error && (
                  <p role="alert" className="sr-preview-error">
                    {error}
                  </p>
                )}
                {!error && firstPage && (
                  <div className="sr-preview-page-wrap">
                    <div className="sr-preview-page">
                      <PageThumbnail page={firstPage} />
                    </div>
                    <figcaption className="sr-preview-caption">
                      Page 1 of {pages.length}
                    </figcaption>
                  </div>
                )}
                {!error && !firstPage && (
                  <p className="sr-preview-caption">No page could be drawn.</p>
                )}
              </div>
              <figcaption className="sr-stage-label">
                Example content · enlarged for reading · rendered by the real preview component
              </figcaption>
            </figure>

            <div className="sr-preview-info">
              <div className="sr-spec-list">
                <div className="sr-spec-row">
                  <span className="sr-spec-key">Page</span>
                  <span className="sr-spec-value">A4 portrait · 210 × 297 mm</span>
                </div>
                <div className="sr-spec-row">
                  <span className="sr-spec-key">Margins</span>
                  <span className="sr-spec-value">20 mm on all sides</span>
                </div>
                <div className="sr-spec-row">
                  <span className="sr-spec-key">Page type</span>
                  <span className="sr-spec-value">Inter · fixed type scale</span>
                </div>
                <div className="sr-spec-row">
                  <span className="sr-spec-key">Type sizes</span>
                  <span className="sr-spec-value">H1 20 pt · H2 14 pt · H3 12 pt · body 10.5 pt</span>
                </div>
                <div className="sr-spec-row">
                  <span className="sr-spec-key">Footer</span>
                  <span className="sr-spec-value">Centred page number · 9 pt</span>
                </div>
                <div className="sr-spec-row">
                  <span className="sr-spec-key">Surface</span>
                  <span className="sr-spec-value">White page · dark text · shared with print</span>
                </div>
              </div>

              <div className="sr-preview-note">
                <span className="sr-panel-label">What this is not</span>
                <p>
                  This is not approved typography, spacing or page composition. The approved
                  walkthrough screenshots are still missing, and no final page style has been
                  chosen.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="sr-footer">
        <div className="sr-wrap sr-footer-inner">
          <p>
            <strong>Sources:</strong> brand guidance and recovered Canva notes in
            <code> docs/assets/brand/README.md</code>; current page preview code.
          </p>
          <p>
            Reference page · 31 December 2026. Type on this page uses neutral Inter and Georgia
            fallbacks. It is not approved product typography. This page does not approve colours,
            typefaces, icons or layout.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default StyleReference;
