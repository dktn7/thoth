import type { ZodError } from "zod";
import {
  canonicalDocumentV1Schema,
  deserializeCanonicalDocumentV1,
  serializeCanonicalDocumentV1,
  type CanonicalDocumentV1,
} from "@/document";
import { DocumentStoreError, type DocumentStore, type DocumentSummary } from "./documentStore";

/**
 * Browser local-storage adapter for the DocumentStore port.
 *
 * Each document is stored as validated canonical JSON under one versioned key:
 * `thoth.document.v1.<documentId>`. There is no index, no network access and
 * no editor or layout data. Corrupt entries reject and are never overwritten.
 */

export const DOCUMENT_STORAGE_KEY_PREFIX = "thoth.document.v1.";

export type StorageLike = Pick<Storage, "length" | "key" | "getItem" | "setItem">;

export type LocalStorageDocumentStoreOptions = {
  /** Storage to use. Defaults to window.localStorage when the adapter first needs it. */
  storage?: StorageLike;
  /** Returns the ISO 8601 timestamp used for updatedAt after a successful save. */
  now?: () => string;
};

function storageKey(id: string): string {
  return `${DOCUMENT_STORAGE_KEY_PREFIX}${id}`;
}

function validationMessage(error: ZodError): string {
  const issue = error.issues[0];
  if (!issue) {
    return "The document does not match the canonical schema.";
  }
  const location = issue.path.length > 0 ? ` at ${issue.path.join(".")}` : "";
  return `The document does not match the canonical schema${location}: ${issue.message}`;
}

function parseStoredDocument(id: string, raw: string): CanonicalDocumentV1 {
  let document: CanonicalDocumentV1;
  try {
    document = deserializeCanonicalDocumentV1(raw);
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : "The saved data is not valid.";
    throw new DocumentStoreError(
      "CorruptEntry",
      `The saved document "${id}" is damaged and was not changed. ${reason}`,
      { cause },
    );
  }

  if (document.id !== id) {
    throw new DocumentStoreError(
      "CorruptEntry",
      `The saved entry under "${storageKey(id)}" holds a different document ID and was not changed.`,
    );
  }

  return document;
}

export class LocalStorageDocumentStore implements DocumentStore {
  private readonly injectedStorage?: StorageLike;
  private readonly now: () => string;

  constructor(options: LocalStorageDocumentStoreOptions = {}) {
    this.injectedStorage = options.storage;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async list(): Promise<DocumentSummary[]> {
    const storage = this.getStorage();
    const keys = this.listKeys(storage);
    const summaries: DocumentSummary[] = [];

    for (const key of keys) {
      const id = key.slice(DOCUMENT_STORAGE_KEY_PREFIX.length);
      const raw = this.readRaw(storage, key);
      if (raw === null) {
        continue;
      }

      const document = parseStoredDocument(id, raw);
      summaries.push({
        id: document.id,
        title: document.title,
        updatedAt: document.updatedAt,
        revision: document.revision,
      });
    }

    summaries.sort(
      (first, second) =>
        Date.parse(second.updatedAt) - Date.parse(first.updatedAt) || first.id.localeCompare(second.id),
    );
    return summaries;
  }

  async load(id: string): Promise<CanonicalDocumentV1 | null> {
    const storage = this.getStorage();
    const raw = this.readRaw(storage, storageKey(id));
    if (raw === null) {
      return null;
    }
    return parseStoredDocument(id, raw);
  }

  async create(document: CanonicalDocumentV1): Promise<CanonicalDocumentV1> {
    const input = this.parseDocument(document);
    const saved = this.parseDocument({ ...input, revision: 0 });
    const storage = this.getStorage();
    const key = storageKey(saved.id);

    if (this.readRaw(storage, key) !== null) {
      throw new DocumentStoreError("Conflict", `A document with ID "${saved.id}" already exists.`);
    }

    this.writeRaw(storage, key, serializeCanonicalDocumentV1(saved));
    return saved;
  }

  async save(document: CanonicalDocumentV1, expectedRevision: number): Promise<CanonicalDocumentV1> {
    const input = this.parseDocument(document);
    if (!Number.isInteger(expectedRevision) || expectedRevision < 0) {
      throw new DocumentStoreError(
        "ValidationFailure",
        "Expected revision must be a whole number of zero or more.",
      );
    }

    const storage = this.getStorage();
    const key = storageKey(input.id);
    const raw = this.readRaw(storage, key);

    if (raw === null) {
      throw new DocumentStoreError(
        "Conflict",
        "The saved document no longer exists. Reload the document list and try again.",
      );
    }

    const stored = parseStoredDocument(input.id, raw);
    if (stored.revision !== expectedRevision) {
      throw new DocumentStoreError(
        "Conflict",
        `Revision conflict: expected revision ${expectedRevision}, but the saved document is at revision ${stored.revision}.`,
      );
    }

    const saved = this.parseDocument({
      ...input,
      revision: expectedRevision + 1,
      updatedAt: this.now(),
    });
    this.writeRaw(storage, key, serializeCanonicalDocumentV1(saved));
    return saved;
  }

  private parseDocument(document: CanonicalDocumentV1): CanonicalDocumentV1 {
    const result = canonicalDocumentV1Schema.safeParse(document);
    if (!result.success) {
      throw new DocumentStoreError("ValidationFailure", validationMessage(result.error), {
        cause: result.error,
      });
    }
    return result.data;
  }

  private getStorage(): StorageLike {
    if (this.injectedStorage) {
      return this.injectedStorage;
    }

    try {
      if (typeof window === "undefined" || !window.localStorage) {
        throw new Error("window.localStorage is not available.");
      }
      return window.localStorage;
    } catch (cause) {
      throw new DocumentStoreError(
        "StorageFailure",
        "Local storage is not available in this browser.",
        { cause },
      );
    }
  }

  private readRaw(storage: StorageLike, key: string): string | null {
    try {
      return storage.getItem(key);
    } catch (cause) {
      throw new DocumentStoreError("StorageFailure", "Local storage could not be read.", { cause });
    }
  }

  private writeRaw(storage: StorageLike, key: string, value: string): void {
    try {
      storage.setItem(key, value);
    } catch (cause) {
      throw new DocumentStoreError(
        "StorageFailure",
        "The document could not be written to local storage. It was not saved.",
        { cause },
      );
    }
  }

  private listKeys(storage: StorageLike): string[] {
    const keys: string[] = [];
    try {
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key !== null && key.startsWith(DOCUMENT_STORAGE_KEY_PREFIX)) {
          keys.push(key);
        }
      }
    } catch (cause) {
      throw new DocumentStoreError("StorageFailure", "Local storage could not be read.", { cause });
    }
    return keys;
  }
}
