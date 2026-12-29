import {
  A4_PORTRAIT_PAGE_SETTINGS,
  createDocumentId,
  displayTitle,
  parseCanonicalDocumentV1,
  type CanonicalBlockV1,
  type CanonicalDocumentV1,
  type IdTokenGenerator,
} from "@/document";
import { DocumentStoreError, type DocumentStore, type DocumentSummary } from "@/persistence";

/**
 * Create, list, open and save use cases for the first slice.
 *
 * These functions depend only on the document domain and the DocumentStore
 * port. Browser APIs and storage keys stay behind the adapter.
 */

/** Returns the current time as an ISO 8601 date-time with a UTC offset. */
export type Clock = () => string;

export type CreateBlankDocumentDependencies = {
  store: DocumentStore;
  newToken: IdTokenGenerator;
  now: Clock;
};

/** A document summary with the label shown in the document list. */
export type DocumentListItem = DocumentSummary & { displayTitle: string };

export async function createBlankDocument({
  store,
  newToken,
  now,
}: CreateBlankDocumentDependencies): Promise<CanonicalDocumentV1> {
  const timestamp = now();
  const document = parseCanonicalDocumentV1({
    schemaVersion: 1,
    id: createDocumentId(newToken),
    revision: 0,
    title: "",
    pageSettings: A4_PORTRAIT_PAGE_SETTINGS,
    blocks: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  return store.create(document);
}

export async function listDocuments(store: DocumentStore): Promise<DocumentListItem[]> {
  const summaries = await store.list();
  return summaries.map((summary) => ({
    ...summary,
    displayTitle: displayTitle(summary.title),
  }));
}

export async function openDocument(
  store: DocumentStore,
  id: string,
): Promise<CanonicalDocumentV1 | null> {
  return store.load(id);
}

/** True when two documents have the same title and block content in order. */
export function documentsHaveSameContent(
  first: Pick<CanonicalDocumentV1, "title" | "blocks">,
  second: Pick<CanonicalDocumentV1, "title" | "blocks">,
): boolean {
  if (first.title !== second.title) {
    return false;
  }
  return blocksHaveSameContent(first.blocks, second.blocks);
}

function blocksHaveSameContent(
  first: readonly CanonicalBlockV1[],
  second: readonly CanonicalBlockV1[],
): boolean {
  if (first.length !== second.length) {
    return false;
  }
  return first.every((block, index) => {
    const other = second[index];
    if (block.id !== other.id || block.type !== other.type || block.text !== other.text) {
      return false;
    }
    if (block.type === "heading") {
      return other.type === "heading" && other.level === block.level;
    }
    return other.type === "paragraph";
  });
}

export type SaveDocumentResult =
  | { status: "saved"; document: CanonicalDocumentV1 }
  | { status: "conflict"; message: string }
  | { status: "save-failed"; message: string };

/**
 * Save the working document through the store port and map every failure to an
 * honest state. The working document revision is the expected revision. A
 * failed or conflicting save never writes data and leaves the input intact.
 */
export async function saveDocument({
  store,
  document,
}: {
  store: DocumentStore;
  document: CanonicalDocumentV1;
}): Promise<SaveDocumentResult> {
  let validated: CanonicalDocumentV1;
  try {
    validated = parseCanonicalDocumentV1(document);
  } catch {
    return {
      status: "save-failed",
      message: "The document is not valid and was not saved.",
    };
  }

  try {
    const saved = await store.save(validated, validated.revision);
    return { status: "saved", document: saved };
  } catch (error) {
    if (error instanceof DocumentStoreError) {
      return {
        status: error.code === "Conflict" ? "conflict" : "save-failed",
        message: error.message,
      };
    }
    return {
      status: "save-failed",
      message: "The document could not be saved. It was not saved.",
    };
  }
}
