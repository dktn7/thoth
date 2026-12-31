import { describe, expect, it } from "vitest";
import { emptyDocumentFixture, threePageFixture } from "@/document";
import {
  LocalStorageDocumentStore,
  type StorageLike,
} from "@/persistence";
import { createBlankDocument, listDocuments, openDocument } from "./documentLifecycle";

class MemoryStorage implements StorageLike {
  private readonly entries = new Map<string, string>();

  get length(): number {
    return this.entries.size;
  }

  key(index: number): string | null {
    return Array.from(this.entries.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.entries.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.entries.set(key, value);
  }
}

const NOW = "2026-12-29T12:00:00.000Z";

function sequentialTokens() {
  let calls = 0;
  return {
    newToken: () => `token_${++calls}`,
    calls: () => calls,
  };
}

function createTestStore() {
  const storage = new MemoryStorage();
  const store = new LocalStorageDocumentStore({ storage, now: () => NOW });
  return { storage, store };
}

describe("document lifecycle use cases", () => {
  it("creates a blank canonical document through the store", async () => {
    const { store } = createTestStore();
    const tokens = sequentialTokens();

    const created = await createBlankDocument({
      store,
      newToken: tokens.newToken,
      now: () => NOW,
    });

    expect(created).toEqual({
      schemaVersion: 1,
      id: "doc_token_1",
      revision: 0,
      title: "",
      pageSettings: {
        size: "A4",
        orientation: "portrait",
        marginMm: { top: 20, right: 20, bottom: 20, left: 20 },
      },
      blocks: [],
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(tokens.calls()).toBe(1);
    await expect(store.load("doc_token_1")).resolves.toEqual(created);
    await expect(store.list()).resolves.toEqual([
      { id: "doc_token_1", title: "", updatedAt: NOW, revision: 0 },
    ]);
  });

  it("creates distinct blank documents on each call", async () => {
    const { store } = createTestStore();
    const tokens = sequentialTokens();

    const first = await createBlankDocument({ store, newToken: tokens.newToken, now: () => NOW });
    const second = await createBlankDocument({ store, newToken: tokens.newToken, now: () => NOW });

    expect(first.id).not.toBe(second.id);
    expect(tokens.calls()).toBe(2);
    const summaries = await store.list();
    expect(summaries.map((summary) => summary.id)).toEqual([first.id, second.id]);
  });

  it("rejects an invalid clock timestamp before saving anything", async () => {
    const { storage, store } = createTestStore();
    const tokens = sequentialTokens();

    await expect(
      createBlankDocument({ store, newToken: tokens.newToken, now: () => "2026-12-29" }),
    ).rejects.toThrow();

    expect(storage.length).toBe(0);
    expect(tokens.calls()).toBe(1);
    await expect(listDocuments(store)).resolves.toEqual([]);
  });

  it("maps raw titles to display titles without changing the stored title", async () => {
    const { store } = createTestStore();
    await store.create(threePageFixture);
    await store.create(emptyDocumentFixture);

    const items = await listDocuments(store);

    expect(items).toEqual([
      {
        id: threePageFixture.id,
        title: threePageFixture.title,
        displayTitle: threePageFixture.title,
        updatedAt: threePageFixture.updatedAt,
        revision: 0,
      },
      {
        id: emptyDocumentFixture.id,
        title: "",
        displayTitle: "Untitled document",
        updatedAt: emptyDocumentFixture.updatedAt,
        revision: 0,
      },
    ]);
    await expect(store.load(emptyDocumentFixture.id)).resolves.toMatchObject({ title: "" });
  });

  it("lists no documents for an empty store", async () => {
    const { store } = createTestStore();

    await expect(listDocuments(store)).resolves.toEqual([]);
  });

  it("opens a saved document and returns null for a missing ID", async () => {
    const { store } = createTestStore();
    const created = await store.create(emptyDocumentFixture);

    await expect(openDocument(store, created.id)).resolves.toEqual(created);
    await expect(openDocument(store, "doc_missing")).resolves.toBeNull();
  });

  it("passes store errors through without hiding them", async () => {
    const { storage, store } = createTestStore();
    storage.setItem("thoth.document.v1.doc_corrupt", "{not json");

    await expect(openDocument(store, "doc_corrupt")).rejects.toMatchObject({
      name: "DocumentStoreError",
      code: "CorruptEntry",
    });
  });
});
