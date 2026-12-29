# First vertical slice — create, edit, save, reopen, preview and PDF

**Status:** Proposed plan; no application change is made by this document. **Date:** 2026-12-28. **Gate:** [Foundation reconciliation gate](../quality/foundation-reconciliation.md) closed 2026-12-28.

## Purpose

Prove one complete manual journey through every core layer:

> Open THOTH → create a document → edit a heading and paragraphs → save → refresh the browser → reopen the document → inspect real laid-out pages → export a PDF → compare the PDF with the preview.

The slice is deliberately small. It proves the boundaries between the canonical document, editor, local storage, page layout and export. It does not attempt Word parity or complete a full roadmap milestone.

## User-visible scope

### Included

- Create a blank general document without sign-in, network access or AI.
- Edit the document title and plain-text body content using only headings (levels 1–3) and paragraphs.
- Use normal typing, block insertion and the editor's undo/redo during the editing session.
- Save explicitly. Show an honest state: `Unsaved changes`, `Saving`, `Saved`, `Save failed` or `Conflict`.
- Refresh and reopen the saved document from a minimal local document list.
- Show an **Outline** built from headings and a separate **Pages** view built from actual laid-out pages.
- Preview real A4 pages with fixed margins, line wrapping, page breaks and page numbers.
- Export through the browser's print-to-PDF path using the same page model and page surfaces as the preview.

### Not included

- Images, captions, tables, lists, rich inline formatting, hyperlinks, custom headers or footers (a fixed page number is included), covers or custom page sizes.
- Named styles, themes, custom fonts, templates, document profiles or reusable components.
- Autosave, crash recovery, version history, comments, tracked changes or collaboration.
- Cloud sync, sign-in, uploads, external services, AI drafting or AI review.
- DOCX, Markdown or other interchange formats.
- A direct PDF file writer, PDF navigation, tagged accessible PDF or print-dialog automation.
- Seshat records or changes to the generated knowledge-graph demonstration.
- A visual redesign, new brand artwork, new typography or icon replacement.
- Final editor-engine, page-layout-engine or PDF-engine selection.

The current prototype's bright lime/emerald accents and existing visual shell stay untouched in this slice. New page previews use a neutral white page inside the current shell. They do not claim approval of final UI tokens.

## Journey and requirement impact

Requirement statuses in [SPECIFICATIONS.md](../../SPECIFICATIONS.md) stay `Planned` until implementation and evidence exist. This table only states what the slice is intended to prove.

| Requirement | Intended slice contribution | Still missing after the slice |
| --- | --- | --- |
| CORE-001 — canonical document representation | Versioned, editor-independent document schema, validation, stable IDs and lossless round trip | Full component set, relations, migrations beyond v1 |
| CORE-002 — create, open and reopen | Create, save, refresh and reopen a named local document | Crash recovery and broader document management |
| CORE-004 — manual editing and undo | Basic manual editing and editor undo/redo without AI | Search, full keyboard audit and editing breadth |
| AUTH-001 — semantic blocks | Typed `heading` and `paragraph` components with IDs | Lists, tables, figures, captions, script elements, references and others |
| AUTH-003 — navigation and true page previews | Separate outline and actual page-rendered thumbnails | Images and styling in previews; full page fidelity |
| LAY-001 — page layout and pagination | A4, fixed margins, line wrapping, page breaks, page numbers and measured pages | Configurable layout, headers and footers, figures, tables, columns and long-document budgets |
| EXP-001 — faithful PDF publishing | Readable, selectable print-to-PDF from the previewed pages | Direct writer, navigation, tagged accessibility, font/link/figure contracts and full fidelity evidence |
| PLT-001 — browser-first platform adapters | Domain, editor, storage, layout and export seams kept separate from browser APIs | Desktop adapters and cross-platform fixture proof |
| SEC-001 — protected data | Local-only data, validation on load/save, no network or secrets | Threat model, remote-sync rules and full privacy acceptance |
| PERF-002 — editor engine decision | Bounded BlockNote 0.22 adapter evidence only | Candidate comparison, scorecard and ADR |

Journey coverage maps to J01, J02 and J05 only as described in the gate record; J03 and J04 stay out of scope.

## Proposed design

### 1. Canonical document v1

The canonical model is the saved source of truth. It contains no editor nodes, HTML, DOM measurements or vendor-specific fields. The exact file names are settled in S1, but the data shape is fixed for this slice:

```ts
type CanonicalDocumentV1 = {
  schemaVersion: 1;
  id: string;
  revision: number;
  title: string;
  pageSettings: {
    size: "A4";
    orientation: "portrait";
    marginMm: { top: 20; right: 20; bottom: 20; left: 20 };
  };
  blocks: CanonicalBlockV1[];
  createdAt: string;
  updatedAt: string;
};

type CanonicalBlockV1 =
  | { id: string; type: "heading"; level: 1 | 2 | 3; text: string }
  | { id: string; type: "paragraph"; text: string };
```

Rules:

- `blocks` array order is reading order. There is no duplicate `order` field.
- Document and block IDs are opaque, generated once and unique within the document. They never derive from text, heading level or array index.
- Block IDs survive typing, split, merge, move, undo, save and reopen. A split keeps the original ID on the first part and assigns a new ID to the second. Undo restores the IDs.
- Plain text only in this slice. Unsupported block types or inline marks are rejected with a visible message and never flattened, dropped or stored in a hidden vendor field.
- Validation runs at every storage and adapter boundary with the existing `zod` dependency. Invalid documents, duplicate IDs and unknown schema versions are rejected without overwriting saved data.
- Only `schemaVersion: 1` exists. There is no legacy persisted document to migrate. Later migrations must be pure, stepwise functions; an unknown newer version opens read-only with a clear message, never as a partially interpreted document.
- A blank title displays as `Untitled document`; the stored title is still user-controlled.

### 2. Boundaries and dependency direction

| Boundary | Responsibility | Must not depend on |
| --- | --- | --- |
| Document domain | Schema, validation, ID helpers, revision rules and fixtures | React, DOM, BlockNote, storage APIs or PDF code |
| Document store port and browser adapter | `list`, `load`, `create`, `save(expectedRevision)`; local persistence and errors | Editor nodes or page measurements |
| Editor adapter port and BlockNote adapter | Map between canonical blocks and the interactive editor; preserve IDs and selection behaviour | Storage keys, layout or export code |
| Layout model | Convert a canonical document into page and line boxes with page numbers | Editor DOM, heading counts, React components or print state |
| Preview and print surfaces | Render the same page model on screen and in print; invoke export | A second pagination implementation |
| Workspace use cases and UI | Create/open/save/reopen, dirty state, status messages, outline, Pages and Export controls | Direct calls into vendor editor data or raw storage keys |

Proposed seams are `src/document/`, `src/persistence/`, `src/editor/`, `src/layout/`, `src/export/` and `src/workspace/` (names may be adjusted in S1). Existing UI primitives remain where they are.

### 3. Editor adapter

- Use the installed `@blocknote/*` 0.22 packages only behind the adapter. This is a spike to prove the journey, not selection of the long-term engine.
- The adapter maps only heading and paragraph blocks. Unsupported block types and inline formatting controls are disabled or rejected with a visible notice. Pasting rich content is accepted only when it maps losslessly to the supported model; otherwise the document stays unchanged and the user sees why.
- Initialise the editor once from a canonical document. Do not remount or replace editor content on each keystroke or save; that would break caret position and undo/redo.
- Use canonical block IDs as editor block IDs where the installed editor supports supplied IDs; otherwise keep an explicit, tested map. Never write the map or editor JSON to storage.
- If the installed editor cannot preserve IDs, supported content and undo/redo across the S3 checks without coupling stored data to it, stop and record the evidence. Evaluate Tiptap/ProseMirror through the existing [editor-engine evaluation](../architecture/editor-engine.md); do not work around the failure by saving BlockNote JSON.

### 4. Local save and reopen

The store port for this slice is:

```ts
type DocumentSummary = { id: string; title: string; updatedAt: string; revision: number };

interface DocumentStore {
  list(): Promise<DocumentSummary[]>;
  load(id: string): Promise<CanonicalDocumentV1 | null>;
  create(document: CanonicalDocumentV1): Promise<CanonicalDocumentV1>;
  save(document: CanonicalDocumentV1, expectedRevision: number): Promise<CanonicalDocumentV1>;
}
```

- Browser adapter: one versioned local-storage key per document, for example `thoth.document.v1.<id>`. `list()` discovers documents by that prefix, so there is no separate index to get out of sync. No network calls.
- `create` writes revision `0`. Each successful `save` verifies the stored revision equals `expectedRevision`, writes revision + 1, updates `updatedAt` and returns the saved document. A mismatch rejects with `Conflict` and leaves both stored and in-memory edits intact.
- `Saved` appears only after the storage write succeeds. A storage exception or quota error shows `Save failed`, keeps the document dirty and never claims success. Corrupt or invalid saved entries show an error and are not silently overwritten.
- Saving does not clear undo history in the current session. Reopening or refreshing starts a fresh editing history.
- A `beforeunload` warning is shown while there are unsaved changes. This is a safety warning, not autosave or recovery.
- Local storage is an adapter for this slice, not a promise that all future documents fit in it. IndexedDB, recovery snapshots, multi-tab coordination and encryption boundaries belong to milestone 03 and later security work.

### 5. Page model and real preview

The layout function takes a canonical document and a text-measurement function, then returns pages. The measurement function is injected so layout tests can use deterministic metrics; the browser adapter measures with the same locally available font used on screen and in print.

```ts
type PageModel = {
  pageNumber: number;
  widthMm: 210;
  heightMm: 297;
  lines: Array<{
    blockId: string;
    text: string;
    style: "h1" | "h2" | "h3" | "body";
    xMm: number;
    yMm: number;
  }>;
};
```

Layout rules for the slice:

- A4 portrait, 20 mm margins, one fixed bundled font family and fixed type scale. No custom fonts.
- Wrap each block into lines within the content width, then fill pages line by line. Long paragraphs may continue on the next page; no content is clipped or shrunk to fit.
- Keep a heading with the first line of the following block. A heading must not be the last item on a page.
- Draw page numbers in the footer area, centred, starting at 1. A document always produces at least one page.
- `Outline` lists headings for navigation. `Pages` renders scaled-down copies of the actual `PageModel` pages. A page thumbnail has no independent layout logic and never derives from the heading count.
- Page thumbnail drag-reorder is removed because the current implementation only reorders tiles without changing document content.

### 6. Print-to-PDF export

- Export uses the same `PageModel` and rendered page surfaces as preview. Each page is a fixed 210 × 297 mm print box with no browser-added layout pass. Print CSS sets `@page { size: A4 portrait; margin: 0; }`, hides the application shell and emits each page with a forced page break.
- Text stays text, not a raster screenshot. No HTML-to-image fallback is allowed.
- The Export control opens the browser print dialog with the print surface active; the user chooses the browser's save-as-PDF option. The slice records this as print-to-PDF, not a direct PDF download.
- Acceptance uses an actual saved PDF checked against the preview: page size, page count, line breaks, page numbers, selectable text and no clipping. The browser and version are recorded. If print settings are needed to suppress browser headers, the evidence records them. If page count or breaks differ, EXP-001 is not met.
- A direct PDF writer, PDF links/outline and tagged accessibility are deferred to a later engine decision. Browser print-to-PDF must not be described as complete PDF fidelity.

## Work packages

Each package is intended to be one bounded pull request. Stop at the first failed package gate; do not build the next package around a broken boundary. No dates or delivery percentages are implied.

### S0 — Tooling baseline (prerequisite)

- **Status:** Complete 28 December 2026. Bun 1.3.14 is the package manager and `bun.lock` is the single canonical lockfile. `package-lock.json` and the legacy binary `bun.lockb` were removed without dependency upgrades. The three lint errors were fixed without changing application behaviour.
- **Scope:** Decide the single package manager and canonical lockfile; fix the 3 existing lint errors without refactoring application behaviour; keep `test` and `build` passing.
- **Evidence:** `npm ci` failed against the old `package-lock.json` while `bun install --frozen-lockfile` succeeded. After the fixes, `bun run lint`, `bun run test` and `bun run build` pass. Lint warnings that do not fail the command remain.
- **Do not:** Upgrade dependencies, add a second lockfile, or mix feature code into this package.
- **Exit:** One reproducible install command, lint passes, test and build pass.

### S1 — Canonical document model and fixtures

- **Status:** Complete 28 December 2026. The model, schema, ID helpers, fixtures and unit tests are in `src/document/`. Exact page count, page breaks and page numbers are proved with the layout in S4, using the block IDs in `threePageFixtureExpectations`.
- **Scope:** Pure TypeScript model, Zod schema, validation, ID helpers and document fixtures from the design above. Add a fixture spanning three pages with a multi-line paragraph split, an orphan-heading case and page numbers. No UI, storage or BlockNote imports.
- **Requirements:** CORE-001; partial AUTH-001 and LAY-001 fixture groundwork.
- **Evidence:** `src/document/schema.test.ts`, `src/document/ids.test.ts` and `src/document/fixtures.test.ts` cover round-trip serialization, ID uniqueness, rejection of invalid fields, duplicate IDs and unknown versions, the empty fixture and the three-page fixture. `bun run lint`, `bun run test` and `bun run build` pass.
- **Exit:** Round-trip serialization preserves IDs, order, metadata and page settings; invalid input, duplicate IDs and unknown versions are rejected; a test asserts serialized output has no BlockNote fields or HTML.

### S2 — Document store and local document lifecycle

- **Status:** Complete 29 December 2026. The port, browser local-storage adapter and minimal create/list/open use cases are in `src/persistence/` and `src/workspace/`. No UI, editor or layout change is made.
- **Scope:** Add the `DocumentStore` port, a browser local-storage adapter and minimal create/list/open use cases. Store validation stays in the domain. No editor replacement yet.
- **Requirements:** CORE-002; partial PLT-001 and SEC-001.
- **Evidence:** `src/persistence/localStorageDocumentStore.test.ts` and `src/workspace/documentLifecycle.test.ts` cover create, list, load, revision increments, stale-revision conflict, corrupt entries, write and read failures, validation failures and the browser default storage path. `bun run lint`, `bun run test`, `bunx tsc --noEmit -p tsconfig.app.json` and `bun run build` pass.
- **Decisions:** `create` validates the document, writes revision `0` and rejects an existing key with `Conflict` without overwriting it, even when the stored entry is corrupt. `save` rejects a stale or missing stored document with `Conflict`, a damaged stored entry with `CorruptEntry` and a failed write with `StorageFailure`; it sets `updatedAt` from an injected clock. `list` rejects with `CorruptEntry` when any entry under the prefix is damaged, so no corrupt document is skipped or overwritten. Error codes are `ValidationFailure`, `Conflict`, `CorruptEntry` and `StorageFailure`. Keys remain `thoth.document.v1.<id>` and no network call is made. No failure path resolves as saved.
- **Exit:** Unit tests cover create, list, load, revision increment, stale-revision rejection, corrupt entry, write/quota failure and validation failure. No failure path reports a saved state.

### S3 — Editor adapter and save/reopen flow

- **Status:** Complete 29 December 2026. The bounded BlockNote 0.22 adapter, workspace save state and minimal document UI are in place. No layout, page preview or export work is included.
- **Scope:** Replace the hardcoded demo content with the active canonical document, using the bounded BlockNote adapter and a simple document list/creation control. Wire the title, Save button and honest status states. Disable or hide non-functional header controls and the fake page-tile reorder. Add the unsaved-change warning.
- **Requirements:** CORE-002, CORE-004; AUTH-001 for headings and paragraphs; PERF-002 spike evidence.
- **Evidence:** `src/editor/blockNoteAdapter.test.ts` (27 tests) covers canonical ↔ editor mapping, the restricted schema, round-trip ID preservation with the real editor, typing and undo/redo, split ID rules and rejection of unsupported blocks, nested blocks, links, inline styles, block properties and invalid IDs. `src/workspace/documentSaving.test.ts` (7 tests) covers revision increments, conflict, missing documents, storage write failure and retry, validation failure and content comparison. `bun run test` (8 files, 84 tests), `bun run lint` (0 errors, 8 pre-existing warnings), `bunx tsc --noEmit -p tsconfig.app.json` and `bun run build` pass. A Playwright-driven headless Chromium 161.0.8219.4 check against the local Vite dev server at `127.0.0.1:3000` used real keyboard, mouse and `localStorage` input and covered: clean start, create a blank document, edit the title and body, undo and redo, make a heading with `# `, Save, inspect the canonical JSON, refresh, create and save a second document, reopen the first from the list, nest and unnest a block to check the unsupported-content notice and blocked save, force a storage write failure and retry, force a stale-revision conflict, the `beforeunload` warning and reload to the stored copy. The check recorded no console or page errors.
- **Decisions:** The adapter schema allows only `heading` (levels 1–3) and `paragraph` blocks, the built-in text and link inline content, and an empty style schema. BlockNote default menus, toolbars and side menu are hidden, and the automatic trailing block is disabled. Headings are created with the Markdown input rules (`# `, `## `, `### `). Canonical block IDs are used as editor block IDs for existing blocks. Blocks created in the editor receive BlockNote-generated IDs (a UUID in the browser check); these opaque values become canonical block IDs on save, so the canonical schema does not require a `blk_` prefix. Splits keep the original ID on the first part and give the second part a new ID; undo restores the original block and ID. A blank document starts in the editor with one empty paragraph that has a fresh `blk_` ID; that paragraph enters the canonical document only when the editor reports a change. Unsupported content is rejected with a visible reason and never flattened or dropped: the working canonical document stays at the last supported blocks, status shows `Unsaved changes` and Save stays disabled until the editor content is supported again (Shift+Tab removes nesting). Save states are `Saved`, `Unsaved changes`, `Saving`, `Save failed` and `Conflict`. `Saved` appears only after the store write resolves. A failed save keeps edits and stored data intact and can be retried. A conflict disables Save and leaves both stored and in-memory edits intact; this slice recovers only by reloading the page to open the stored copy. Edits made while a save is in flight stay in memory as unsaved changes. Creating or opening another document with unsaved changes asks for confirmation before discarding them. The Save button is wired in the header; Search, Export and Settings are disabled with a note that they are not available in this slice. The document panel lists saved documents newest first with a New control; the fake page tiles and drag reorder are removed. The Neural Brain demonstration panel is unchanged. The editor is created once per opened or created document and is not remounted on save, so undo history survives a save and resets on reopen.
- **Exit:** Met. Adapter tests cover mapping, rejection and ID preservation; the browser check covers typing, undo/redo, save, refresh and reopen, and confirms the saved JSON has only canonical fields. The editor-engine decision stays open (see [editor engine evaluation](../architecture/editor-engine.md)).
- **Limits:** The browser check ran in headless Chromium with Playwright, not a manual pass in a desktop browser, and no visual review against an approved design exists. The storage failure was simulated by making `setItem` throw, not by filling a real browser quota. Conflict recovery is reload only; there is no merge, multi-tab coordination, autosave or crash recovery. Pasting rich clipboard content was not exercised in the browser; the adapter rejects links, styles and unsupported blocks by structure. Long-document performance was not measured, so PERF-002 evidence is limited to the bounded adapter checks recorded in the editor-engine document.

### S4 — Page layout and real Pages preview

- **Status:** Complete 29 December 2026. The pure layout model, browser text measurer, A4 page surface, Outline and Pages views are in place. Print-to-PDF export and a fixture control in the workspace are not included.
- **Scope:** Add the pure layout function, browser line measurer, A4 page/line boxes, heading-with-next rule, page numbers and the `Outline` / `Pages` views rendered from `PageModel`.
- **Requirements:** LAY-001; partial AUTH-003.
- **Evidence:** `src/layout/layoutDocument.test.ts` (13 tests) covers the empty document (one empty A4 page numbered 1), the other minimum-one-page cases, the three-page fixture (3 pages, page numbers 1–3, every line inside the 20 mm margins, all text preserved in reading order, `blk_2c68f1d9` split across pages 1–2, `blk_d507b2e8` not the last line on its page and followed on the same page by `blk_39a1c6f4`), word wrapping, whitespace normalization, long-word breaking without dropped characters, paragraph continuation at the top of the next page, orphan-heading prevention (a heading moves with the first line of the following block; a run of consecutive headings stays together; a heading with no following block may end a page), unchanged earlier placement when only a later block, title or revision changes, page count independent of heading count, and use of the injected measurer. `src/components/pagesAndOutline.test.tsx` (8 tests) checks that every rendered page, line and page number matches `layoutDocument` output through the shared `PageSurface`/`PageThumbnail`, that an empty document shows one numbered page, that 10 headings still give one page, that a long paragraph with no headings gives multiple pages, the Pages and Neural Brain tabs, Outline order and navigation requests, empty headings and empty states. `bun run test` (10 files, 105 tests), `bun run lint` (0 errors, 8 pre-existing warnings), `bunx tsc --noEmit -p tsconfig.app.json` and `bun run build` pass. A Playwright-driven headless Chromium 161.0.8219.4 check against the local Vite dev server at `127.0.0.1:3000` measured real wrapped pages with the bundled Inter font: the fixture rendered 3 A4 pages (44, 45 and 38 lines), page numbers 1–3 centred at 285 mm, and 8 Outline items, so page count did not equal heading count. Every rendered line stayed inside the content box (20 mm left and top, right edge ≤ 190 mm, bottom ≤ 277 mm). Page 2 began with the continued paragraph at 20 mm, and the kept heading stayed with the following paragraph. An Outline click scrolled the editor to the clicked heading. A new blank document showed one empty numbered page; typing a heading and a paragraph updated Outline and Pages live; Save and reload kept them. Ten short headings fit on one page; a 1,200-word paragraph with no headings spanned 2 pages with every word preserved. The Neural Brain tab still rendered its canvas. No console or page errors were recorded.
- **Decisions:** The pure layout lives in `src/layout/pageModel.ts` and imports only document types. It takes a canonical document and an injected text measurer and returns `PageModel[]`; it does not read the title, heading count, editor DOM, React, storage or print state. Pages are A4 portrait (210 × 297 mm) with the document's fixed 20 mm margins. The fixed type scale uses one bundled font family (Inter, from the BlockNote font package): h1 20 pt, h2 14 pt, h3 12 pt and body 10.5 pt, with fixed line heights and space before each block. Line boxes collapse whitespace runs to one space and trim block edges; a word wider than the 170 mm content width breaks by characters so no text is lost. Lines are placed top to bottom at x = 20 mm; `yMm` is the top of the line box. Page numbers are drawn by the page surface from `page.pageNumber` (9 pt, centred at 285 mm) and are not stored in `lines`. A document always produces at least one page. A heading is placed on the current page only when the heading, any consecutive headings after it, and the space plus first line height of the first following non-heading block all fit; otherwise the heading run moves to the next page. A heading with no following block may end a page. Page text on screen is measured with canvas `measureText` using the same bundled font, weights and sizes, and converted to millimetres; the layout recomputes after the fonts finish loading. If a 2D canvas is unavailable, Pages shows an error instead of drawing approximate pages. `PageSurface` renders one page at true 210 × 297 mm with text in millimetres; `PageThumbnail` wraps that same surface in a CSS transform scale based on the available width. This replaced scaling the font with container query units, which made rendered thumbnail lines about 1 mm wider than the measured width. The left panel stacks Documents and Outline. The right panel has tabs for Pages (default) and Neural Brain, and shows the page count from `pages.length`. The Neural Brain graph logic is unchanged; its wrapper and header moved to the tab panel so Pages can use the right panel, and the canvas unmounts while another tab is active. Outline navigation sends a block-scroll request through the workspace context; the editor surface scrolls the matching block into view, so the Outline component does not query editor DOM. Outline and Pages both read the working canonical document and update as the user types.
- **Exit:** Met. Layout tests cover empty and three-page fixtures, line wrapping, page continuation, orphan-heading prevention, minimum one page and stable placement when only an unrelated block changes. Component tests confirm every rendered page and line comes from the same `PageModel` and that heading count does not set page count.
- **Limits:** The browser check ran in headless Chromium with Playwright, not a manual pass in a desktop browser, and no approved visual design exists for the page preview; the type scale, spacing and neutral white page are implementation choices for this slice. The fixture was seeded directly into local storage for the browser check; a workspace control to open the fixture is S5 work. Layout recomputes the full working document on each editor change; long-document performance was not measured. The canvas-unavailable error state and the fallback-font path were not exercised in the browser. Print-to-PDF parity and a saved-PDF inspection remain S5 work.

### S5 — Print-to-PDF path and acceptance evidence

- **Status:** Complete 29 December 2026 for the automated Chromium print-to-PDF path. A manual pass in a visible desktop print dialog is still open (see Limits).
- **Scope:** Add print-only page rendering, the fixed A4 print stylesheet and the Export action. Add the fixture to the workspace for manual proof.
- **Requirements:** EXP-001 partial acceptance; LAY-001 evidence.
- **Evidence:** `src/export/printToPdf.test.ts` (4 tests) covers ordering (load fonts, wait a frame, then call `window.print`), a missing print dialog, no ready print pages (including a preview page outside the print root) and a font-load failure. `src/components/printExport.test.tsx` (5 tests) covers the Export disabled states and titles, the missing-dialog alert, the Export flow opening `window.print` once when pages are ready, the sample button, and the provider storing the three-page fixture once and reopening the saved copy through the real sample control. `src/components/pagesAndOutline.test.tsx` (9 tests) checks that the hidden print surface renders the same pages, lines, positions and page numbers as the preview at 210 × 297 mm with no thumbnail transform. `bun run test` (12 files, 115 tests), `bun run lint` (0 errors, 8 pre-existing warnings), `bunx tsc --noEmit -p tsconfig.app.json` and `bun run build` pass. A Playwright-driven headless Chromium 161.0.8219.4 check at a 1440 × 900 viewport against the local Vite dev server at `127.0.0.1:3000` showed: Export disabled and no print pages before a document opens; **Open three-page sample** opens the fixture in the Saved state and lists it; the preview and print surface both have 3 pages (44, 45 and 38 lines) with identical text, block IDs, styles, positions and page numbers; the print root is `display: none` on screen; all preview lines and glyph extents stay inside the 20 mm margins (left 20.00 mm, right ≤ 189.86 mm, top 20.00 mm, bottom ≤ 275.60 mm); in print media the app root is hidden, the body is 210 mm wide, the three pages are 210 × 297 mm at tops 0, 297 and 594 mm with no transform and `break-after` of `page`, `page` and `auto`; print glyph extents stay inside 20 mm left, 189.86 mm right, 20.26 mm top and 275.26 mm bottom; Export calls `window.print` once and shows no alert; reload opens the saved sample again with 3 preview and print pages, status `Saved`, and page numbers 1–3; no console or page errors. A saved Chromium print-to-PDF of that same live page (`page.pdf` with `preferCSSPageSize: true` and `printBackground: true`) was opened and compared with the preview using pdfjs-dist 4: 3 pages; each page MediaBox is 594.96 × 841.92 pt (209.89 × 297.01 mm; nominal A4 within PDF point rounding); line counts and every line text match the preview page by page (44, 45, 38 lines; 0 mismatched lines); the complete text on each page is selectable and equals the preview text; the footer on pages 1–3 is exactly `1`, `2` and `3`, centred at 104.94, 105.03 and 104.95 mm with the baseline at 288.13 mm; all text stays inside the margins (left ≥ 20.00 mm, right ≤ 189.96 mm, top baseline ≥ 24.08 mm, bottom baseline ≤ 274.37 mm); page 2 starts with the continued paragraph `blk_2c68f1d9` (`printing usually works.`), and heading `blk_d507b2e8` stays with `blk_39a1c6f4` on page 2; the PDF has no raster images (0 image XObjects on every page and no `/Subtype /Image`) and embeds 3 Inter font programs (Inter Regular, Bold and SemiBold) with vector text operators on every page (3655, 3785 and 3145).
- **Decisions:** `PrintSurface` renders the same `pages` array that `PagesPanel` computes for the preview; `PagesPanel` portals it to `document.body` so it sits outside the app shell, and it stays mounted when the Neural Brain tab is selected. Screen CSS hides `.thoth-print-root`. Print CSS sets `@page { size: A4 portrait; margin: 0; }`, hides `#root`, shows `.thoth-print-root`, and gives each `.thoth-print-page` a fixed 210 × 297 mm box with `break-after: page` (auto on the last page) and no thumbnail transform. Text remains text; there is no HTML-to-image fallback. `src/export/printToPdf.ts` is the browser print adapter: it checks for a print function, awaits the bundled page fonts, waits one animation frame for any font-driven relayout, refuses to open the dialog when no print pages exist, then calls `window.print()`. The header Export button is disabled without an active document or while content is unsupported, and shows a short alert when the browser lacks a print dialog or pages are not ready. The new **Open three-page sample** control in the Documents panel opens the saved fixture if it exists; otherwise it validates the fixture, stores it through `store.create` at revision `0`, then opens it. Unsaved edits still require confirmation before switching. No dependency is added to the project; the PDF inspection used pdfjs-dist in `/tmp`. Requirement statuses in [SPECIFICATIONS.md](../../SPECIFICATIONS.md) remain `Planned`: the full scope and acceptance of LAY-001, AUTH-003 and EXP-001 (configurable layout, custom headers and footers, styling and images in previews, a direct PDF writer, PDF navigation/links, tagged accessibility, font/link/figure contracts and complete fidelity evidence) are not met, and this uncommitted slice has no PR link. Partial evidence is recorded here and the roadmap is unchanged.
- **Exit:** Met for the automated Chromium check: preview and saved PDF agree on A4 page size, page count, page breaks, page numbers, selectable text and no clipping, with browser version and print settings recorded below. The manual desktop print-dialog limit is recorded and is not claimed as verified.
- **Limits:** The saved PDF came from Chromium 161.0.8219.4 in headless Playwright through `page.pdf` on the live page with `preferCSSPageSize: true`, `printBackground: true` and default browser headers and footers off; it was not saved with **Save as PDF** in a visible desktop dialog. The Export action's call to `window.print` was verified with a test counter in place of the dialog. No manual pass was run in Chrome, Edge, Firefox or Safari. For a desktop Save as PDF check, use default scale, no browser margins and headers and footers off, with background graphics on if the browser omits backgrounds; the printable page uses only dark text on white. Only the three-page fixture was exported and inspected in the browser; an empty-document PDF and a PDF after manual edits were not separately inspected, though layout and component tests cover the model and print surface for those cases. The PDF MediaBox decodes to 209.89 × 297.01 mm, about 0.1 mm under nominal A4 because of PDF point rounding; no sub-millimetre tolerance contract exists. There is no direct PDF writer, PDF outline, links, tagged accessibility, custom header or footer, or claim of complete PDF fidelity. Browser print headers, margins or extra pages were not observed in the headless check, but a desktop browser that adds them would break parity until the print settings are corrected or a direct PDF writer is chosen through an ADR.

## Acceptance checklist for the whole slice

| Check | Pass condition | Evidence type |
| --- | --- | --- |
| Fresh create | Blank editable document opens without sign-in, AI or network | Automated component test and manual check |
| Manual edit and undo | Title, heading and paragraph edits work; undo/redo restores prior text and structure | Automated adapter test and manual check |
| Canonical storage | Saved payload validates as v1 and contains no BlockNote, ProseMirror, HTML or DOM fields | Unit test |
| Save and reopen | Save → refresh → reopen restores title, page settings, order, text and every block ID | Automated store test and manual check |
| Unsupported content | Unsupported block or paste shows a notice and does not change the document | Adapter test and manual check |
| Save failures | Storage error leaves the document dirty; stale revision reports conflict; corrupt data is not overwritten | Unit test and component check |
| Real pages | Empty document has one page; three-page fixture produces three laid-out pages; long paragraphs wrap and continue; headings never end a page alone | Layout unit tests |
| Pages versus outline | Pages panel shows actual page content; outline is separate; heading count never sets page count | Component test and manual check |
| PDF parity | Saved PDF has A4 page size, matching count/breaks/numbers, selectable text, no clipping | Inspected PDF and recorded browser settings |
| Regression | Agreed lint, test and build commands pass; no new console errors in the checked flow | Command output |

UI evidence must come from the implemented slice. Approved-walkthrough screenshots do not exist and must not be substituted or recreated.

## Risks and stop rules

| Risk | Check | Stop rule |
| --- | --- | --- |
| BlockNote 0.22 cannot keep canonical IDs, undo and restricted content behind the adapter | S3 adapter tests and manual undo check | Stop and evaluate the editor engine before persisting more UI work. Do not store vendor JSON |
| Line measurement differs between preview and print | S4 tests plus S5 saved-PDF comparison | Do not mark EXP-001 met. Fix with the shared page model or evaluate a direct PDF renderer |
| Browser print adds headers, margins or extra pages | S5 manual PDF inspection | Record the limitation; do not claim parity. Choose a direct PDF writer through a new ADR if needed |
| Storage quota or failure loses user edits | S2 failure tests and S3 status checks | Keep dirty content in memory and show failure. Never show `Saved` on an unconfirmed write |
| A second lockfile is added or `bun.lock` drifts from `package.json` | `bun install --frozen-lockfile` and S0 | Do not add feature pull requests on a non-reproducible baseline |

## Definition of done

The slice is done when the manual journey passes from a clean start, all acceptance checks have recorded evidence, the saved file is canonical JSON, the PDF has been inspected against the preview, and the documents list the real limits. A passing build or a screenshot alone does not finish the slice.
