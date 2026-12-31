import { A4_PORTRAIT_PAGE_SETTINGS, type CanonicalDocumentV1 } from "./schema";

/**
 * Pure document fixtures for tests. No UI, storage or editor code.
 *
 * `threePageFixture` is structured as the layout fixture for the first slice:
 * plain headings and paragraphs sized to span three A4 pages at the chosen
 * slice metrics. Layout behaviour is verified in S4, not here. The IDs in
 * `threePageFixtureExpectations` mark the blocks that S4 must check for a
 * paragraph continuing across a page break and for a heading kept with the
 * first line of the following paragraph. Page numbers are produced by the
 * layout model, never stored in the canonical document.
 */

export const emptyDocumentFixture: CanonicalDocumentV1 = {
  schemaVersion: 1,
  id: "doc_4e0b7a21",
  revision: 0,
  title: "",
  pageSettings: A4_PORTRAIT_PAGE_SETTINGS,
  blocks: [],
  createdAt: "2026-12-28T09:00:00.000Z",
  updatedAt: "2026-12-28T09:00:00.000Z",
};

export const threePageFixture: CanonicalDocumentV1 = {
  schemaVersion: 1,
  id: "doc_6c1e9b47",
  revision: 3,
  title: "A field guide to calm document work",
  pageSettings: A4_PORTRAIT_PAGE_SETTINGS,
  blocks: [
    {
      id: "blk_0a7f3c92",
      type: "heading",
      level: 1,
      text: "A field guide to calm document work",
    },
    {
      id: "blk_5d2b8e14",
      type: "paragraph",
      text: "This sample document gives the first slice a realistic body of text to edit, save and paginate. It uses only headings and paragraphs. Every block has a stable ID, and every word is original test content. Use it to check that the title, the page settings and the order of blocks survive a save and reopen.",
    },
    {
      id: "blk_c93a6f07",
      type: "heading",
      level: 2,
      text: "Start with a clear page",
    },
    {
      id: "blk_1e84d2b6",
      type: "paragraph",
      text: "A calm workspace does not begin with more controls. It begins with a clear page and a few dependable actions. The writer should know where the document is stored, which changes are saved and what the page will look like when it is printed. Start each document with one purpose. Write the purpose as a single sentence, then add only the sections that help a reader act on it. Headings show the path through the document, and paragraphs carry the detail. When the purpose changes, change the heading before adding more text. A simple outline is easier to review than a long page filled with unfinished ideas.",
    },
    {
      id: "blk_7b05c9a3",
      type: "heading",
      level: 3,
      text: "Keep the first draft simple",
    },
    {
      id: "blk_f2618e4d",
      type: "paragraph",
      text: "Keep the first draft simple. Use short paragraphs, name each section with a clear heading and leave detailed formatting for later. A reader can follow a plain structure even when the visual design is still under review. Short sentences also make review easier, because each sentence states one idea and each paragraph answers one question. If a section feels heavy, split it into two sections with headings that describe what each part covers. Write in the active voice, name the actor in each step and put the most important fact first. Then read the section again and remove any sentence that repeats an earlier point without adding a condition or an example.",
    },
    {
      id: "blk_49d0a7c8",
      type: "paragraph",
      text: "Drafting is easier when the writer can see the whole path. A heading list shows the order of ideas, while the page view shows how the text will reach the reader on paper. Keep these two views separate. The heading list helps the writer jump between sections. The page view uses the real layout, so a long paragraph can show where it wraps and where it moves to the next page. Neither view should change the stored text. Both views are results of reading the same canonical document.",
    },
    {
      id: "blk_a3e7b520",
      type: "heading",
      level: 2,
      text: "Let a long paragraph continue across pages",
    },
    {
      id: "blk_2c68f1d9",
      type: "paragraph",
      text: "This longer paragraph exists to wrap across several lines and to continue on the next page without a manual break. It describes how a writer can move from a rough outline to a finished section while keeping the document easy to read. Begin with the decision the reader needs to make. Explain why the decision matters, then give the facts that support it. Keep the order natural, so each sentence builds on the one before it. If a detail belongs to a later step, move it there instead of adding a long aside. When the text grows past the space left on a page, the layout should continue it on the following page without clipping a line or shrinking the type. The page number stays at the bottom, and the next page begins with the rest of the same paragraph. This behaviour matters for guides, procedures and reports, because a paragraph is a unit of meaning and should not be cut short for layout reasons. A careful layout also keeps headings with the first lines of the text that follows them, so the reader never finds a heading alone at the bottom of a page. Use this paragraph to check line wrapping, page continuation and text selection in the printed result. Read the paragraph once on screen and once in the saved PDF. The words, line breaks and page break should match, and the text should still be selectable. If a line is clipped or a word disappears, record the browser, the page size and the print settings before changing any code. A small, repeatable check is worth more than a broad promise that printing usually works.",
    },
    {
      id: "blk_8e14a6c3",
      type: "paragraph",
      text: "When the paragraph finishes on the next page, the page must still feel complete. Margins should stay even, the text block should use the full content width and the footer should hold only the page number. Do not adjust the type size to make a paragraph fit. Do not hide an overflow line or move a heading just to fill the space. A page may end with white space when the next block needs room. That white space is part of the layout, not a missing feature. Consistency between pages helps a reader trust the preview and print the document without checking every line by hand.",
    },
    {
      id: "blk_d507b2e8",
      type: "heading",
      level: 3,
      text: "Keep headings with the text that follows",
    },
    {
      id: "blk_39a1c6f4",
      type: "paragraph",
      text: "A heading introduces the paragraph below it. If the heading lands at the very bottom of a page, both the heading and the first line of the next paragraph should move to the following page. This rule prevents an orphan heading, which is a heading that appears alone at the bottom of a page. The layout must measure the heading height and the height of the first following line before it places the heading. If the pair does not fit, the whole pair moves to the next page. The same rule applies to every heading level in this slice, from level one to level three. A heading is a promise about the text that follows, so keep the promise on the same page whenever the page has room for both parts.",
    },
    {
      id: "blk_b6f2d8a1",
      type: "paragraph",
      text: "White space at the foot of a page can look like a mistake to a new writer, but it protects meaning. A page break that falls between a heading and its opening sentence makes the reader turn the page to learn what the heading introduces. The keep-with-next rule avoids that small interruption. It also makes the printed result easier to scan, because each page begins with a complete idea. When the following paragraph is longer than the remaining space, place the heading and the first line together on the next page and let the paragraph continue from there. Do not squeeze spacing or reduce the font to win back a few millimetres of paper.",
    },
    {
      id: "blk_74c3e9b5",
      type: "paragraph",
      text: "Keep the slice small and prove one complete journey. A writer should be able to open the application, create a blank document, type a title, add a heading and a few paragraphs, press Save, refresh the browser and open the same document again. Then the writer should see real pages and print them to PDF. Each step must work without an account, a network connection or an AI service. When every step works, the next slice can add more block types and richer styles without guessing which layer is responsible for a failure.",
    },
    {
      id: "blk_e081a4c7",
      type: "heading",
      level: 2,
      text: "Save, refresh and reopen",
    },
    {
      id: "blk_5a2f7d39",
      type: "paragraph",
      text: "Save the document, refresh the browser and open it again. Confirm that the title, page settings, block order and every block ID survive the round trip. The saved data is JSON that follows the canonical schema. It does not contain editor nodes, HTML or browser measurements. A document that fails validation must not replace the saved copy. If the stored revision does not match the revision expected by the save action, report a conflict and keep the edits in memory. Clear save states help the writer know whether the document is safe before they close the tab. The word Saved must appear only after the storage write succeeds. If the write fails, keep the document marked as unsaved and show the reason in plain language.",
    },
    {
      id: "blk_9c46b1e2",
      type: "paragraph",
      text: "A document ID and its block IDs are opaque values. They are created once and never derived from text, heading level or array position. Typing in a paragraph does not change its ID. Splitting a paragraph keeps the original ID on the first part and gives a new ID to the second part. Merging two blocks keeps the first ID and retires the second. Undo restores the earlier structure and the earlier IDs. These rules matter because other features will point at blocks by ID, and a changing ID would turn a simple edit into a broken reference. Validation also rejects duplicate IDs, so a corrupted save cannot create two blocks with the same name.",
    },
    {
      id: "blk_31d8e5a6",
      type: "paragraph",
      text: "A page preview is useful only when it shows the page that print will produce. A tile for each heading is a navigation aid, not a page preview. Keep the outline and the pages view separate and let the outline list the headings in reading order. The pages view renders the real page model, including the line breaks and the page numbers. If the document has three pages, the pages view shows three pages. The number of headings must never decide the number of pages. A document with no headings can still be long, and a document with many short headings can still fit on one page.",
    },
    {
      id: "blk_f7b09c43",
      type: "paragraph",
      text: "Build the page model before drawing any page on screen or on paper. The model takes the canonical document and a text measurer, then returns pages with positioned lines. Preview and print both draw those pages, so they share one source of truth. When the two outputs differ, fix the model or the measurement, not one renderer alone. This separation also keeps the domain free of browser layout calls, which makes the page rules testable with simple measurements. Long paragraphs wrap and continue, headings stay with the next block and page numbers count from one.",
    },
    {
      id: "blk_68e2a1d5",
      type: "heading",
      level: 3,
      text: "Review the final read-through",
    },
    {
      id: "blk_0d95f3b8",
      type: "paragraph",
      text: "Read the printed result as a reader would. Start at page one, follow the headings and check that each page number is present. Look for a heading alone at the bottom of a page, a line that reaches past the margin or a word split in an awkward place. Compare the page count with the preview. If the print settings add their own headers or margins, write that down and fix the settings before repeating the check. Print output that hides these problems is not ready for a claim of faithful export. Keep the evidence with the document: the browser name, the browser version, the page count and any settings that were needed to match the preview.",
    },
    {
      id: "blk_7e4a2c65",
      type: "paragraph",
      text: "Record the browser name and version for every print check. Save the PDF, open it in a viewer and count the pages. Each page should be A4 portrait with equal margins. Text should be selectable, and copying a sentence should return the same words that appear in the editor. Page numbers should start at one and continue in order. When the preview and the PDF agree, the fixture has done its job. When they differ, keep the limitation visible and fix the shared page model instead of patching one surface. A direct PDF writer, tagged accessibility and PDF navigation are outside this slice. Do not describe browser print-to-PDF as complete export fidelity.",
    },
    {
      id: "blk_c16f9d80",
      type: "heading",
      level: 2,
      text: "Close with a short checklist",
    },
    {
      id: "blk_3b8d5e72",
      type: "paragraph",
      text: "Use a short checklist at the end of a review. Is the title present? Are the headings in order? Does each paragraph stay readable across a page break? Do the page numbers match? Can the text be selected in the saved PDF? If each answer is yes, the document is ready for the next round of review. This fixture stays small on purpose. It has three pages of plain text, one long paragraph that must continue across a page break and one heading that must stay with its paragraph. The outline and the pages view both read this same document, so a change to any block shows up in both places without a second copy of the content.",
    },
  ],
  createdAt: "2026-12-28T09:00:00.000Z",
  updatedAt: "2026-12-28T09:35:00.000Z",
};

/**
 * Layout expectations for S4. These values are not stored in the canonical
 * document. The layout tests must prove them against the page model.
 */
export const threePageFixtureExpectations = Object.freeze({
  pageCount: 3,
  pageNumbers: [1, 2, 3] as const,
  multiLineSplitParagraphId: "blk_2c68f1d9",
  keepWithNextHeadingId: "blk_d507b2e8",
});
