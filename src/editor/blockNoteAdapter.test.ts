import { afterEach, describe, expect, it } from "vitest";
import { BlockNoteEditor } from "@blocknote/core";
import { emptyDocumentFixture, threePageFixture } from "@/document";
import {
  canonicalBlocksToEditorBlocks,
  canonicalDocumentToEditorInitialContent,
  editorBlocksToCanonicalBlocks,
  sliceBlockNoteSchema,
  type EditorBlockInput,
  type SliceBlockNoteEditor,
} from "./blockNoteAdapter";

const hosts: HTMLElement[] = [];
const editors: SliceBlockNoteEditor[] = [];

async function mountEditor(initialContent: EditorBlockInput[]): Promise<SliceBlockNoteEditor> {
  const editor = BlockNoteEditor.create({
    schema: sliceBlockNoteSchema,
    trailingBlock: false,
    initialContent,
  }) as SliceBlockNoteEditor;
  const host = document.createElement("div");
  document.body.appendChild(host);
  editor.mount(host);
  await new Promise((resolve) => setTimeout(resolve, 0));
  editors.push(editor);
  hosts.push(host);
  return editor;
}

type HistoryCommands = {
  undo: () => boolean;
  redo: () => boolean;
};

function historyCommands(editor: SliceBlockNoteEditor): HistoryCommands {
  return editor._tiptapEditor.commands as unknown as HistoryCommands;
}

function pressKey(editor: SliceBlockNoteEditor, key: string, keyCode: number): boolean {
  const view = editor.prosemirrorView;
  if (!view) {
    throw new Error("The editor view is not mounted.");
  }
  const event = new KeyboardEvent("keydown", {
    key,
    code: key,
    keyCode,
    bubbles: true,
  } as KeyboardEventInit);
  return view.someProp("handleKeyDown", (handler) => handler(view, event)) === true;
}

afterEach(() => {
  for (const editor of editors.splice(0)) {
    editor.mount(undefined);
  }
  for (const host of hosts.splice(0)) {
    host.remove();
  }
});

describe("BlockNote adapter mapping", () => {
  it("maps canonical blocks to editor blocks in reading order and keeps every ID", () => {
    const mapped = canonicalBlocksToEditorBlocks(threePageFixture.blocks);

    expect(mapped).toHaveLength(threePageFixture.blocks.length);
    mapped.forEach((block, index) => {
      const source = threePageFixture.blocks[index];
      expect(block.id).toBe(source.id);
      expect(block.type).toBe(source.type);
      expect(block.content).toBe(source.text);
      if (block.type === "heading" && source.type === "heading") {
        expect(block.props.level).toBe(source.level);
      }
    });
  });

  it("starts an empty canonical document with one empty paragraph that gets a fresh block ID", () => {
    let calls = 0;
    const blank = canonicalDocumentToEditorInitialContent(emptyDocumentFixture, {
      createEmptyBlockId: () => {
        calls += 1;
        return "blk_blank";
      },
    });

    expect(calls).toBe(1);
    expect(blank).toEqual([{ id: "blk_blank", type: "paragraph", content: "" }]);

    const filled = canonicalDocumentToEditorInitialContent(threePageFixture, {
      createEmptyBlockId: () => {
        throw new Error("The empty-block ID generator must not run for a non-empty document.");
      },
    });
    expect(filled).toEqual(canonicalBlocksToEditorBlocks(threePageFixture.blocks));
  });

  it("restricts the editor schema to headings, paragraphs and unstyled text", () => {
    expect(Object.keys(sliceBlockNoteSchema.blockSchema).sort()).toEqual(["heading", "paragraph"]);
    expect(Object.keys(sliceBlockNoteSchema.inlineContentSchema).sort()).toEqual(["link", "text"]);
    expect(Object.keys(sliceBlockNoteSchema.styleSchema)).toEqual([]);
  });

  it("loads canonical content into the real editor and reads it back with the same IDs and order", () => {
    const initialContent = canonicalDocumentToEditorInitialContent(threePageFixture, {
      createEmptyBlockId: () => "blk_unused",
    });
    const editor = BlockNoteEditor.create({
      schema: sliceBlockNoteSchema,
      trailingBlock: false,
      initialContent,
    }) as SliceBlockNoteEditor;

    expect(editor.document.map((block) => block.id)).toEqual(
      threePageFixture.blocks.map((block) => block.id),
    );

    const conversion = editorBlocksToCanonicalBlocks(editor.document, threePageFixture.id);
    expect(conversion).toEqual({ status: "ok", blocks: threePageFixture.blocks });
  });

  it("accepts a valid block list and an empty block list", () => {
    expect(editorBlocksToCanonicalBlocks([], "doc_empty")).toEqual({ status: "ok", blocks: [] });
    expect(
      editorBlocksToCanonicalBlocks(
        [
          {
            id: "blk_text",
            type: "paragraph",
            content: [{ type: "text", text: "Plain text", styles: {} }],
            props: { textColor: "default", backgroundColor: "default", textAlignment: "left" },
            children: [],
          },
        ],
        "doc_valid",
      ),
    ).toEqual({
      status: "ok",
      blocks: [{ id: "blk_text", type: "paragraph", text: "Plain text" }],
    });
  });
});

describe("BlockNote editor behaviour behind the adapter", () => {
  it("keeps the block ID across typing and undo/redo", async () => {
    const editor = await mountEditor([
      { id: "blk_heading", type: "heading", props: { level: 2 }, content: "Title" },
      { id: "blk_body", type: "paragraph", content: "Original" },
    ]);

    editor.setTextCursorPosition("blk_body", "end");
    editor.insertInlineContent(" text");

    expect(editor.document.map((block) => block.id)).toEqual(["blk_heading", "blk_body"]);
    expect(editorBlocksToCanonicalBlocks(editor.document, "doc_test")).toEqual({
      status: "ok",
      blocks: [
        { id: "blk_heading", type: "heading", level: 2, text: "Title" },
        { id: "blk_body", type: "paragraph", text: "Original text" },
      ],
    });

    expect(historyCommands(editor).undo()).toBe(true);
    expect(editor.document.map((block) => block.id)).toEqual(["blk_heading", "blk_body"]);
    expect(editorBlocksToCanonicalBlocks(editor.document, "doc_test")).toEqual({
      status: "ok",
      blocks: [
        { id: "blk_heading", type: "heading", level: 2, text: "Title" },
        { id: "blk_body", type: "paragraph", text: "Original" },
      ],
    });

    expect(historyCommands(editor).redo()).toBe(true);
    expect(editorBlocksToCanonicalBlocks(editor.document, "doc_test")).toEqual({
      status: "ok",
      blocks: [
        { id: "blk_heading", type: "heading", level: 2, text: "Title" },
        { id: "blk_body", type: "paragraph", text: "Original text" },
      ],
    });
  });

  it("keeps the original ID on the first part of a split and gives the second part a new ID", async () => {
    const editor = await mountEditor([
      { id: "blk_split", type: "paragraph", content: "First part" },
    ]);
    editor.setTextCursorPosition("blk_split", "end");

    expect(pressKey(editor, "Enter", 13)).toBe(true);

    const afterSplit = editor.document.map((block) => block.id);
    expect(afterSplit).toHaveLength(2);
    expect(afterSplit[0]).toBe("blk_split");
    expect(afterSplit[1]).not.toBe("blk_split");
    expect(afterSplit[1].length).toBeGreaterThan(0);

    expect(historyCommands(editor).undo()).toBe(true);
    expect(editor.document.map((block) => block.id)).toEqual(["blk_split"]);
    expect(editorBlocksToCanonicalBlocks(editor.document, "doc_split")).toEqual({
      status: "ok",
      blocks: [{ id: "blk_split", type: "paragraph", text: "First part" }],
    });

    expect(historyCommands(editor).redo()).toBe(true);
    expect(editor.document.map((block) => block.id)).toEqual(afterSplit);

    editor.insertInlineContent("Second part");
    expect(editorBlocksToCanonicalBlocks(editor.document, "doc_split")).toEqual({
      status: "ok",
      blocks: [
        { id: "blk_split", type: "paragraph", text: "First part" },
        { id: afterSplit[1], type: "paragraph", text: "Second part" },
      ],
    });
  });

  it("rejects nested blocks created with Tab in the real editor", async () => {
    const editor = await mountEditor([
      { id: "blk_first", type: "paragraph", content: "First" },
      { id: "blk_second", type: "paragraph", content: "Second" },
    ]);
    editor.setTextCursorPosition("blk_second", "end");

    expect(pressKey(editor, "Tab", 9)).toBe(true);

    const conversion = editorBlocksToCanonicalBlocks(editor.document, "doc_nested");
    expect(conversion.status).toBe("rejected");
    if (conversion.status === "rejected") {
      expect(conversion.reason).toContain("Nested blocks are not supported");
    }
  });
});

describe("BlockNote adapter rejection", () => {
  const plainParagraph = {
    id: "blk_plain",
    type: "paragraph",
    content: [{ type: "text", text: "Plain", styles: {} }],
    props: { textColor: "default", backgroundColor: "default", textAlignment: "left" },
    children: [],
  };

  const cases: Array<{
    name: string;
    blocks: unknown[];
    documentId?: string;
    reasonPart: string;
  }> = [
    {
      name: "an image block",
      blocks: [{ id: "blk_img", type: "image", content: [], props: {}, children: [] }],
      reasonPart: 'the type "image"',
    },
    {
      name: "a bullet list block",
      blocks: [{ id: "blk_list", type: "bulletListItem", content: [], props: {}, children: [] }],
      reasonPart: 'the type "bulletListItem"',
    },
    {
      name: "a heading with level 4",
      blocks: [
        {
          id: "blk_h4",
          type: "heading",
          props: { level: 4, textColor: "default", backgroundColor: "default", textAlignment: "left" },
          content: [{ type: "text", text: "Deep", styles: {} }],
          children: [],
        },
      ],
      reasonPart: "Heading level must be 1, 2 or 3.",
    },
    {
      name: "a heading with no level",
      blocks: [{ id: "blk_h", type: "heading", props: {}, content: [], children: [] }],
      reasonPart: "Heading level must be 1, 2 or 3.",
    },
    {
      name: "nested child blocks",
      blocks: [{ ...plainParagraph, id: "blk_parent", children: [plainParagraph] }],
      reasonPart: "Nested blocks are not supported",
    },
    {
      name: "non-array children",
      blocks: [{ ...plainParagraph, children: "nested" }],
      reasonPart: "Nested blocks are not supported",
    },
    {
      name: "bold inline text",
      blocks: [
        {
          ...plainParagraph,
          content: [{ type: "text", text: "Bold", styles: { bold: true } }],
        },
      ],
      reasonPart: "Inline formatting is not supported",
    },
    {
      name: "a text color style",
      blocks: [
        {
          ...plainParagraph,
          content: [{ type: "text", text: "Red", styles: { textColor: "red" } }],
        },
      ],
      reasonPart: "Inline formatting is not supported",
    },
    {
      name: "a link inline item",
      blocks: [
        {
          ...plainParagraph,
          content: [
            {
              type: "link",
              href: "https://example.com",
              content: [{ type: "text", text: "Site", styles: {} }],
            },
          ],
        },
      ],
      reasonPart: "Links and inline annotations are not supported",
    },
    {
      name: "a block text color",
      blocks: [{ ...plainParagraph, props: { textColor: "red" } }],
      reasonPart: "Text color is not supported",
    },
    {
      name: "a block background color",
      blocks: [{ ...plainParagraph, props: { backgroundColor: "blue" } }],
      reasonPart: "Block color is not supported",
    },
    {
      name: "a text alignment",
      blocks: [{ ...plainParagraph, props: { textAlignment: "center" } }],
      reasonPart: "Text alignment is not supported",
    },
    {
      name: "duplicate block IDs",
      blocks: [plainParagraph, { ...plainParagraph }],
      reasonPart: "More than one block uses the ID",
    },
    {
      name: "a block ID that equals the document ID",
      blocks: [{ ...plainParagraph, id: "doc_same" }],
      documentId: "doc_same",
      reasonPart: "conflicts with the document ID",
    },
    {
      name: "a block with no ID",
      blocks: [{ type: "paragraph", content: "No ID", props: {}, children: [] }],
      reasonPart: "no ID",
    },
    {
      name: "a block with an empty ID",
      blocks: [{ ...plainParagraph, id: "" }],
      reasonPart: "no ID",
    },
    {
      name: "non-text content",
      blocks: [{ ...plainParagraph, content: 42 }],
      reasonPart: "not plain text",
    },
    {
      name: "text inline content that cannot be read",
      blocks: [{ ...plainParagraph, content: [{ type: "text", text: 5, styles: {} }] }],
      reasonPart: "cannot be read",
    },
    {
      name: "an unknown block shape",
      blocks: ["not a block"],
      reasonPart: "unknown shape",
    },
  ];

  for (const testCase of cases) {
    it(`rejects ${testCase.name} with a reason`, () => {
      const result = editorBlocksToCanonicalBlocks(testCase.blocks, testCase.documentId);

      expect(result.status).toBe("rejected");
      if (result.status === "rejected") {
        expect(result.reason).toContain(testCase.reasonPart);
      }
    });
  }
});
