import {
  BlockNoteSchema,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  type BlockNoteEditor,
} from "@blocknote/core";
import type { CanonicalBlockV1, CanonicalDocumentV1 } from "@/document";

/**
 * Bounded BlockNote 0.22 adapter for the first slice.
 *
 * The editor schema contains only heading and paragraph blocks with no inline
 * style marks. BlockNote also keeps its built-in link inline content so the
 * schema type is complete; links are rejected by the conversion below.
 * Canonical block IDs are supplied to the editor as block IDs. Unsupported
 * blocks, nested blocks, links, styles and non-default block properties are
 * rejected with a reason instead of being flattened or dropped. Nothing in
 * this module reads storage or layout data.
 */

export function createSliceBlockNoteSchema() {
  return BlockNoteSchema.create({
    blockSpecs: {
      paragraph: defaultBlockSpecs.paragraph,
      heading: defaultBlockSpecs.heading,
    },
    inlineContentSpecs: {
      text: defaultInlineContentSpecs.text,
      link: defaultInlineContentSpecs.link,
    },
    styleSpecs: {},
  });
}

export const sliceBlockNoteSchema = createSliceBlockNoteSchema();

export type SliceBlockNoteSchema = typeof sliceBlockNoteSchema;

export type SliceBlockNoteEditor = BlockNoteEditor<
  SliceBlockNoteSchema["blockSchema"],
  SliceBlockNoteSchema["inlineContentSchema"],
  SliceBlockNoteSchema["styleSchema"]
>;

export type EditorBlockInput =
  | { id: string; type: "heading"; props: { level: 1 | 2 | 3 }; content: string }
  | { id: string; type: "paragraph"; content: string };

export type EditorBlocksConversion =
  | { status: "ok"; blocks: CanonicalBlockV1[] }
  | { status: "rejected"; reason: string };

/** Map canonical blocks to BlockNote partial blocks, preserving order and IDs. */
export function canonicalBlocksToEditorBlocks(
  blocks: readonly CanonicalBlockV1[],
): EditorBlockInput[] {
  return blocks.map((block) =>
    block.type === "heading"
      ? {
          id: block.id,
          type: "heading",
          props: { level: block.level },
          content: block.text,
        }
      : { id: block.id, type: "paragraph", content: block.text },
  );
}

/**
 * Build initial editor content for a canonical document.
 *
 * BlockNote requires at least one block. A document with no blocks starts with
 * one empty paragraph that gets a fresh canonical block ID. The paragraph is
 * not added to the canonical document until the editor reports a change.
 */
export function canonicalDocumentToEditorInitialContent(
  document: CanonicalDocumentV1,
  options: { createEmptyBlockId: () => string },
): EditorBlockInput[] {
  if (document.blocks.length > 0) {
    return canonicalBlocksToEditorBlocks(document.blocks);
  }
  return [{ id: options.createEmptyBlockId(), type: "paragraph", content: "" }];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rejection(reason: string): EditorBlocksConversion {
  return { status: "rejected", reason };
}

type InlineTextResult =
  | { status: "ok"; text: string }
  | { status: "rejected"; reason: string };

function readInlineText(block: Record<string, unknown>): InlineTextResult {
  const content = block.content;
  if (content === undefined || content === null) {
    return { status: "ok", text: "" };
  }
  if (typeof content === "string") {
    return { status: "ok", text: content };
  }
  if (!Array.isArray(content)) {
    return { status: "rejected", reason: "This block has content that is not plain text." };
  }

  let text = "";
  for (const item of content) {
    if (typeof item === "string") {
      text += item;
      continue;
    }
    if (!isRecord(item)) {
      return { status: "rejected", reason: "This block has content that is not plain text." };
    }
    if (item.type !== "text") {
      return {
        status: "rejected",
        reason: "Links and inline annotations are not supported in this slice.",
      };
    }
    if (typeof item.text !== "string") {
      return {
        status: "rejected",
        reason: "This block has text content that cannot be read.",
      };
    }
    const styles = item.styles;
    if (styles !== undefined && styles !== null) {
      if (!isRecord(styles)) {
        return {
          status: "rejected",
          reason: "Inline formatting is not supported in this slice.",
        };
      }
      for (const value of Object.values(styles)) {
        if (value !== undefined && value !== null && value !== false && value !== "default") {
          return {
            status: "rejected",
            reason:
              "Inline formatting is not supported in this slice. Remove the formatting before you save.",
          };
        }
      }
    }
    text += item.text;
  }
  return { status: "ok", text };
}

function readBlockPropsProblem(props: unknown): string | null {
  if (props === undefined || props === null) {
    return null;
  }
  if (!isRecord(props)) {
    return "This block has properties that are not supported in this slice.";
  }
  if (props.textColor !== undefined && props.textColor !== "default") {
    return "Text color is not supported in this slice.";
  }
  if (props.backgroundColor !== undefined && props.backgroundColor !== "default") {
    return "Block color is not supported in this slice.";
  }
  if (props.textAlignment !== undefined && props.textAlignment !== "left") {
    return "Text alignment is not supported in this slice.";
  }
  return null;
}

/**
 * Map editor blocks back to canonical blocks. Returns a reason when any block
 * cannot be represented losslessly in the canonical v1 model.
 */
export function editorBlocksToCanonicalBlocks(
  blocks: readonly unknown[],
  documentId?: string,
): EditorBlocksConversion {
  const result: CanonicalBlockV1[] = [];
  const seenIds = new Set<string>();

  for (const block of blocks) {
    if (!isRecord(block)) {
      return rejection("A block has an unknown shape and cannot be saved.");
    }

    const id = block.id;
    if (typeof id !== "string" || id.length === 0) {
      return rejection("A block has no ID, so the document cannot be saved safely.");
    }
    if (documentId !== undefined && id === documentId) {
      return rejection(`The block ID "${id}" conflicts with the document ID.`);
    }
    if (seenIds.has(id)) {
      return rejection(`More than one block uses the ID "${id}".`);
    }
    seenIds.add(id);

    const children = block.children;
    if (children !== undefined && children !== null) {
      if (!Array.isArray(children) || children.length > 0) {
        return rejection(
          "Nested blocks are not supported in this slice. Move the block back to the top level with Shift+Tab before you save.",
        );
      }
    }

    const propsProblem = readBlockPropsProblem(block.props);
    if (propsProblem !== null) {
      return rejection(propsProblem);
    }

    const type = block.type;
    if (type !== "heading" && type !== "paragraph") {
      const label =
        typeof type === "string" && type.length > 0 ? `the type "${type}"` : "an unknown type";
      return rejection(`Only headings and paragraphs are supported in this slice. Found ${label}.`);
    }

    const textResult = readInlineText(block);
    if (textResult.status === "rejected") {
      return rejection(textResult.reason);
    }

    if (type === "heading") {
      const level = isRecord(block.props) ? block.props.level : undefined;
      if (level !== 1 && level !== 2 && level !== 3) {
        return rejection("Heading level must be 1, 2 or 3.");
      }
      result.push({ id, type: "heading", level, text: textResult.text });
    } else {
      result.push({ id, type: "paragraph", text: textResult.text });
    }
  }

  return { status: "ok", blocks: result };
}
