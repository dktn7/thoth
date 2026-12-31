import type { CanonicalDocumentV1 } from "@/document";

/**
 * Document store port for the first slice.
 *
 * The port speaks only canonical documents and plain summaries. It must not
 * depend on editor nodes, layout measurements or browser APIs. Adapters reject
 * with a DocumentStoreError so callers can show an honest state.
 */

export type DocumentSummary = {
  id: string;
  title: string;
  updatedAt: string;
  revision: number;
};

export interface DocumentStore {
  list(): Promise<DocumentSummary[]>;
  load(id: string): Promise<CanonicalDocumentV1 | null>;
  create(document: CanonicalDocumentV1): Promise<CanonicalDocumentV1>;
  save(document: CanonicalDocumentV1, expectedRevision: number): Promise<CanonicalDocumentV1>;
}

export type DocumentStoreErrorCode =
  | "ValidationFailure"
  | "Conflict"
  | "CorruptEntry"
  | "StorageFailure";

export class DocumentStoreError extends Error {
  readonly code: DocumentStoreErrorCode;
  readonly cause?: unknown;

  constructor(code: DocumentStoreErrorCode, message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = "DocumentStoreError";
    this.code = code;
    this.cause = options?.cause;
  }
}
