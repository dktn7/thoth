import { beforeEach, describe, expect, it } from "vitest";
import {
  serializeCanonicalDocumentV1,
  threePageFixture,
  type CanonicalDocumentV1,
} from "@/document";
import { DocumentStoreError } from "./documentStore";
import {
  DOCUMENT_STORAGE_KEY_PREFIX,
  LocalStorageDocumentStore,
  type StorageLike,
} from "./localStorageDocumentStore";

class MemoryStorage implements StorageLike {
  private readonly entries = new Map<string, string>();
  failWrites = false;
  failReads = false;
  failKeys = false;
  readonly writeError = Object.assign(new Error("Quota exceeded while writing."), {
    name: "QuotaExceededError",
  });

  get length(): number {
    return this.entries.size;
  }

  key(index: number): string | null {
    if (this.failKeys) {
      throw new Error("Storage keys could not be read.");
    }
    return Array.from(this.entries.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    if (this.failReads) {
      throw new Error("Storage could not be read.");
    }
    return this.entries.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) {
      throw this.writeError;
    }
    this.entries.set(key, value);
  }

  remove(key: string): void {
    this.entries.delete(key);
  }

  rawEntries(): Array<[string, string]> {
    return Array.from(this.entries.entries());
  }
}

const key = (id: string) => `${DOCUMENT_STORAGE_KEY_PREFIX}${id}`;

function makeDocument(overrides: Partial<CanonicalDocumentV1> = {}): CanonicalDocumentV1 {
  return {
    schemaVersion: 1,
    id: "doc_store_test",
    revision: 0,
    title: "Store test",
    pageSettings: {
      size: "A4",
      orientation: "portrait",
      marginMm: { top: 20, right: 20, bottom: 20, left: 20 },
    },
    blocks: [
      { id: "blk_store_heading", type: "heading", level: 1, text: "Heading" },
      { id: "blk_store_body", type: "paragraph", text: "Body text." },
    ],
    createdAt: "2026-12-29T08:00:00.000Z",
    updatedAt: "2026-12-29T08:00:00.000Z",
    ...overrides,
  };
}

async function captureStoreError(promise: Promise<unknown>): Promise<DocumentStoreError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DocumentStoreError) {
      return error;
    }
    throw error;
  }
  throw new Error("Expected the store call to reject.");
}

describe("LocalStorageDocumentStore", () => {
  let storage: MemoryStorage;

  function createStore(initialTime = "2026-12-29T09:00:00.000Z") {
    const clock = { value: initialTime };
    const store = new LocalStorageDocumentStore({ storage, now: () => clock.value });
    return { store, clock };
  }

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  describe("create", () => {
    it("writes revision 0 under the versioned key with only canonical fields", async () => {
      const { store } = createStore();
      const input: CanonicalDocumentV1 = {
        ...threePageFixture,
        revision: 5,
        createdAt: "2026-12-29T08:00:00.000Z",
        updatedAt: "2026-12-29T08:05:00.000Z",
      };

      const saved = await store.create(input);

      expect(saved.revision).toBe(0);
      expect(saved.id).toBe(threePageFixture.id);
      expect(saved.title).toBe(threePageFixture.title);
      expect(saved.pageSettings).toEqual(threePageFixture.pageSettings);
      expect(saved.blocks.map((block) => block.id)).toEqual(
        threePageFixture.blocks.map((block) => block.id),
      );
      expect(saved.createdAt).toBe("2026-12-29T08:00:00.000Z");
      expect(saved.updatedAt).toBe("2026-12-29T08:05:00.000Z");

      const raw = storage.getItem(key(threePageFixture.id));
      expect(raw).not.toBeNull();
      expect(storage.rawEntries()).toHaveLength(1);
      expect(JSON.parse(raw as string)).toEqual(saved);
      expect(Object.keys(JSON.parse(raw as string) as Record<string, unknown>).sort()).toEqual(
        [
          "blocks",
          "createdAt",
          "id",
          "pageSettings",
          "revision",
          "schemaVersion",
          "title",
          "updatedAt",
        ].sort(),
      );
      expect((raw as string).toLowerCase()).not.toContain("blocknote");
      expect((raw as string).toLowerCase()).not.toContain("prosemirror");
      expect(raw as string).not.toMatch(/<[a-z!/][^>]*>/i);

      await expect(store.load(threePageFixture.id)).resolves.toEqual(saved);
    });

    it("rejects invalid documents with ValidationFailure and writes nothing", async () => {
      const { store } = createStore();
      const invalidDocuments: unknown[] = [
        {
          ...makeDocument(),
          blocks: [
            { id: "blk_dup", type: "paragraph", text: "First" },
            { id: "blk_dup", type: "paragraph", text: "Second" },
          ],
        },
        { ...makeDocument(), schemaVersion: 2 },
        { ...makeDocument(), blockNote: { version: "0.22.0", blocks: [] } },
        {
          ...makeDocument(),
          blocks: [{ id: "blk_bad_level", type: "heading", level: 4, text: "Bad" }],
        },
        { ...makeDocument(), revision: -1 },
        { ...makeDocument(), blocks: [{ id: "blk_marked", type: "paragraph", text: "Bold", marks: [] }] },
      ];

      for (const invalid of invalidDocuments) {
        const error = await captureStoreError(store.create(invalid as CanonicalDocumentV1));
        expect(error.code).toBe("ValidationFailure");
      }

      expect(storage.rawEntries()).toEqual([]);
      await expect(store.list()).resolves.toEqual([]);
    });

    it("rejects a duplicate document ID with Conflict and keeps the stored copy", async () => {
      const { store } = createStore();
      const original = await store.create(makeDocument());
      const before = storage.getItem(key(original.id));

      const error = await captureStoreError(store.create({ ...original, title: "Overwrite attempt" }));

      expect(error.code).toBe("Conflict");
      expect(error.message).toContain("already exists");
      expect(storage.getItem(key(original.id))).toBe(before);
      await expect(store.load(original.id)).resolves.toEqual(original);
    });

    it("rejects a duplicate ID even when the stored entry is corrupt and keeps the raw data", async () => {
      const { store } = createStore();
      const corruptRaw = "{not json";
      storage.setItem(key("doc_corrupt"), corruptRaw);

      const error = await captureStoreError(store.create(makeDocument({ id: "doc_corrupt" })));

      expect(error.code).toBe("Conflict");
      expect(storage.getItem(key("doc_corrupt"))).toBe(corruptRaw);
    });

    it("rejects a failed write with StorageFailure and stores nothing", async () => {
      const { store } = createStore();
      storage.failWrites = true;

      const error = await captureStoreError(store.create(makeDocument()));

      expect(error.code).toBe("StorageFailure");
      expect(error.cause).toBe(storage.writeError);
      expect(error.message).toContain("not saved");
      expect(storage.rawEntries()).toEqual([]);
    });
  });

  describe("list", () => {
    it("returns an empty list when no documents exist and ignores unrelated keys", async () => {
      const { store } = createStore();
      storage.setItem("thoth.document.v2.doc_future", "{}");
      storage.setItem("thoth.document.settings", "{}");
      storage.setItem("other", "value");

      await expect(store.list()).resolves.toEqual([]);
    });

    it("discovers documents by prefix and returns newer summaries first", async () => {
      const { store } = createStore();
      storage.setItem("unrelated.value", "ignore me");
      const documents = [
        makeDocument({
          id: "doc_a",
          title: "Older",
          revision: 2,
          updatedAt: "2026-12-29T08:00:00.000Z",
        }),
        makeDocument({
          id: "doc_b",
          title: "Newest B",
          revision: 4,
          updatedAt: "2026-12-29T10:00:00.000Z",
        }),
        makeDocument({
          id: "doc_c",
          title: "Newest C",
          revision: 1,
          updatedAt: "2026-12-29T10:00:00.000Z",
        }),
        makeDocument({
          id: "doc_d",
          title: "",
          revision: 0,
          updatedAt: "2026-12-29T09:00:00.000Z",
        }),
      ];
      for (const document of documents) {
        storage.setItem(key(document.id), serializeCanonicalDocumentV1(document));
      }

      await expect(store.list()).resolves.toEqual([
        {
          id: "doc_b",
          title: "Newest B",
          updatedAt: "2026-12-29T10:00:00.000Z",
          revision: 4,
        },
        {
          id: "doc_c",
          title: "Newest C",
          updatedAt: "2026-12-29T10:00:00.000Z",
          revision: 1,
        },
        {
          id: "doc_d",
          title: "",
          updatedAt: "2026-12-29T09:00:00.000Z",
          revision: 0,
        },
        {
          id: "doc_a",
          title: "Older",
          updatedAt: "2026-12-29T08:00:00.000Z",
          revision: 2,
        },
      ]);
    });

    it("includes documents created through the store with their raw title", async () => {
      const { store } = createStore();
      const empty = await store.create(makeDocument({ id: "doc_blank", title: "" }));

      const summaries = await store.list();

      expect(summaries).toEqual([
        {
          id: empty.id,
          title: "",
          updatedAt: empty.updatedAt,
          revision: 0,
        },
      ]);
    });

    it("rejects with CorruptEntry when any saved entry is damaged and keeps the raw data", async () => {
      const { store } = createStore();
      const valid = await store.create(makeDocument({ id: "doc_valid" }));
      const corruptEntries: Array<[string, string]> = [
        ["doc_bad_json", "{not json"],
        [
          "doc_bad_schema",
          JSON.stringify({ ...makeDocument({ id: "doc_bad_schema" }), schemaVersion: 2 }),
        ],
        [
          "doc_bad_duplicate_ids",
          JSON.stringify({
            ...makeDocument({ id: "doc_bad_duplicate_ids" }),
            blocks: [
              { id: "blk_same", type: "paragraph", text: "One" },
              { id: "blk_same", type: "paragraph", text: "Two" },
            ],
          }),
        ],
        [
          "doc_mismatched_key",
          serializeCanonicalDocumentV1(makeDocument({ id: "doc_other" })),
        ],
      ];

      for (const [id, raw] of corruptEntries) {
        storage.setItem(key(id), raw);

        const error = await captureStoreError(store.list());
        expect(error.code).toBe("CorruptEntry");
        expect(error.message).toContain(id);
        expect(storage.getItem(key(id))).toBe(raw);
        storage.remove(key(id));
      }

      await expect(store.list()).resolves.toEqual([
        {
          id: "doc_valid",
          title: valid.title,
          updatedAt: valid.updatedAt,
          revision: 0,
        },
      ]);
      await expect(store.load("doc_valid")).resolves.toEqual(valid);
    });
  });

  describe("load", () => {
    it("returns null when the document does not exist", async () => {
      const { store } = createStore();
      storage.setItem("unrelated.doc_missing", "{}");

      await expect(store.load("doc_missing")).resolves.toBeNull();
    });

    it("loads a saved canonical document with IDs, order, metadata and page settings", async () => {
      const { store } = createStore();
      storage.setItem(key(threePageFixture.id), serializeCanonicalDocumentV1(threePageFixture));

      const loaded = await store.load(threePageFixture.id);

      expect(loaded).toEqual(threePageFixture);
      expect(loaded?.id).toBe(threePageFixture.id);
      expect(loaded?.blocks.map((block) => block.id)).toEqual(
        threePageFixture.blocks.map((block) => block.id),
      );
      expect(loaded?.pageSettings).toEqual(threePageFixture.pageSettings);
    });

    it("rejects corrupt JSON or invalid document data with CorruptEntry without returning null", async () => {
      const { store } = createStore();
      const invalidRaw = JSON.stringify({
        ...makeDocument({ id: "doc_invalid" }),
        blocks: [
          { id: "blk_same", type: "paragraph", text: "One" },
          { id: "blk_same", type: "paragraph", text: "Two" },
        ],
      });
      const vendorRaw = JSON.stringify({
        ...makeDocument({ id: "doc_vendor" }),
        blockNote: { blocks: [] },
      });
      storage.setItem(key("doc_bad_json"), "{not json");
      storage.setItem(key("doc_invalid"), invalidRaw);
      storage.setItem(key("doc_vendor"), vendorRaw);
      storage.setItem(key("doc_future"), JSON.stringify({ ...makeDocument({ id: "doc_future" }), schemaVersion: 2 }));

      for (const [id, raw] of [
        ["doc_bad_json", "{not json"],
        ["doc_invalid", invalidRaw],
        ["doc_vendor", vendorRaw],
      ] as const) {
        const error = await captureStoreError(store.load(id));
        expect(error.code).toBe("CorruptEntry");
        expect(storage.getItem(key(id))).toBe(raw);
      }

      const futureError = await captureStoreError(store.load("doc_future"));
      expect(futureError.code).toBe("CorruptEntry");
      expect(storage.getItem(key("doc_future"))).not.toBeNull();
    });

    it("rejects an entry stored under a different document ID", async () => {
      const { store } = createStore();
      const raw = serializeCanonicalDocumentV1(makeDocument({ id: "doc_other" }));
      storage.setItem(key("doc_claimed"), raw);

      const error = await captureStoreError(store.load("doc_claimed"));

      expect(error.code).toBe("CorruptEntry");
      expect(error.message).toContain("different document ID");
      expect(storage.getItem(key("doc_claimed"))).toBe(raw);
    });
  });

  describe("save", () => {
    it("increments the revision, updates updatedAt and persists the returned document", async () => {
      const { store, clock } = createStore();
      const created = await store.create(makeDocument());
      expect(created.revision).toBe(0);

      clock.value = "2026-12-29T09:30:00.000Z";
      const firstEdit: CanonicalDocumentV1 = {
        ...created,
        title: "First edit",
        blocks: [
          ...created.blocks,
          { id: "blk_added", type: "paragraph", text: "Added text." },
        ],
      };
      const firstSaved = await store.save(firstEdit, 0);

      expect(firstSaved).toEqual({
        ...firstEdit,
        revision: 1,
        updatedAt: "2026-12-29T09:30:00.000Z",
      });
      expect(firstSaved.id).toBe(created.id);
      expect(firstSaved.createdAt).toBe(created.createdAt);
      expect(firstSaved.pageSettings).toEqual(created.pageSettings);
      expect(firstSaved.blocks.map((block) => block.id)).toEqual([
        ...created.blocks.map((block) => block.id),
        "blk_added",
      ]);
      expect(JSON.parse(storage.getItem(key(created.id)) as string)).toEqual(firstSaved);
      await expect(store.load(created.id)).resolves.toEqual(firstSaved);

      clock.value = "2026-12-29T09:45:00.000Z";
      const secondSaved = await store.save({ ...firstSaved, title: "Second edit" }, 1);

      expect(secondSaved.revision).toBe(2);
      expect(secondSaved.title).toBe("Second edit");
      expect(secondSaved.updatedAt).toBe("2026-12-29T09:45:00.000Z");
      expect(secondSaved.createdAt).toBe(created.createdAt);
      expect(JSON.parse(storage.getItem(key(created.id)) as string)).toEqual(secondSaved);
      await expect(store.load(created.id)).resolves.toEqual(secondSaved);
    });

    it("rejects a stale revision with Conflict and leaves stored and in-memory edits intact", async () => {
      const { store, clock } = createStore();
      const created = await store.create(makeDocument());

      clock.value = "2026-12-29T09:10:00.000Z";
      const firstSaved = await store.save({ ...created, title: "Saved first" }, 0);
      const storedAfterFirst = storage.getItem(key(created.id));

      clock.value = "2026-12-29T09:20:00.000Z";
      const staleEdit: CanonicalDocumentV1 = { ...created, title: "Stale edit" };
      const staleEditSnapshot = JSON.parse(JSON.stringify(staleEdit));

      const error = await captureStoreError(store.save(staleEdit, 0));

      expect(error.code).toBe("Conflict");
      expect(error.message).toContain("expected revision 0");
      expect(error.message).toContain("revision 1");
      expect(storage.getItem(key(created.id))).toBe(storedAfterFirst);
      expect(staleEdit).toEqual(staleEditSnapshot);
      expect(staleEdit.title).toBe("Stale edit");
      expect(staleEdit.revision).toBe(0);
      await expect(store.load(created.id)).resolves.toEqual(firstSaved);

      const retried = await store.save(staleEdit, 1);

      expect(retried.revision).toBe(2);
      expect(retried.title).toBe("Stale edit");
      expect(retried.updatedAt).toBe("2026-12-29T09:20:00.000Z");
      await expect(store.load(created.id)).resolves.toEqual(retried);
    });

    it("rejects a save for a document that is not stored with Conflict and does not create it", async () => {
      const { store } = createStore();

      const error = await captureStoreError(store.save(makeDocument({ id: "doc_missing" }), 0));

      expect(error.code).toBe("Conflict");
      expect(error.message).toContain("no longer exists");
      expect(storage.rawEntries()).toEqual([]);
      await expect(store.load("doc_missing")).resolves.toBeNull();
    });

    it("rejects invalid documents and invalid expected revisions with ValidationFailure without writing", async () => {
      const { store } = createStore();
      const created = await store.create(makeDocument());
      const before = storage.getItem(key(created.id));
      const invalidDocuments: unknown[] = [
        {
          ...created,
          blocks: [
            { id: "blk_dup", type: "paragraph", text: "First" },
            { id: "blk_dup", type: "paragraph", text: "Second" },
          ],
        },
        { ...created, title: 42 },
        { ...created, schemaVersion: 2 },
        { ...created, blockNote: { blocks: [] } },
      ];

      for (const invalid of invalidDocuments) {
        const error = await captureStoreError(store.save(invalid as CanonicalDocumentV1, 0));
        expect(error.code).toBe("ValidationFailure");
      }

      for (const expectedRevision of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
        const error = await captureStoreError(store.save(created, expectedRevision));
        expect(error.code).toBe("ValidationFailure");
      }

      expect(storage.getItem(key(created.id))).toBe(before);
      await expect(store.load(created.id)).resolves.toEqual(created);
    });

    it("rejects a save when the clock returns an invalid timestamp without writing", async () => {
      const { store } = createStore("not-a-date");
      const created = await store.create(makeDocument());
      const before = storage.getItem(key(created.id));

      const error = await captureStoreError(store.save({ ...created, title: "Edited" }, 0));

      expect(error.code).toBe("ValidationFailure");
      expect(error.message).toContain("updatedAt");
      expect(storage.getItem(key(created.id))).toBe(before);
      await expect(store.load(created.id)).resolves.toEqual(created);
    });

    it("rejects a save over a corrupt or invalid stored entry with CorruptEntry and keeps the raw data", async () => {
      const { store } = createStore();
      const corruptRaw = "{not json";
      storage.setItem(key("doc_corrupt"), corruptRaw);

      const corruptError = await captureStoreError(
        store.save(makeDocument({ id: "doc_corrupt", title: "Edited" }), 0),
      );

      expect(corruptError.code).toBe("CorruptEntry");
      expect(storage.getItem(key("doc_corrupt"))).toBe(corruptRaw);

      const invalidRaw = JSON.stringify({
        ...makeDocument({ id: "doc_invalid_saved" }),
        schemaVersion: 9,
      });
      storage.setItem(key("doc_invalid_saved"), invalidRaw);

      const invalidError = await captureStoreError(
        store.save(makeDocument({ id: "doc_invalid_saved", title: "Edited" }), 0),
      );

      expect(invalidError.code).toBe("CorruptEntry");
      expect(storage.getItem(key("doc_invalid_saved"))).toBe(invalidRaw);

      const mismatchRaw = serializeCanonicalDocumentV1(makeDocument({ id: "doc_other" }));
      storage.setItem(key("doc_claimed"), mismatchRaw);

      const mismatchError = await captureStoreError(
        store.save(makeDocument({ id: "doc_claimed", title: "Edited" }), 0),
      );

      expect(mismatchError.code).toBe("CorruptEntry");
      expect(storage.getItem(key("doc_claimed"))).toBe(mismatchRaw);
    });

    it("rejects a failed write with StorageFailure, keeps stored and in-memory edits, and allows a retry", async () => {
      const { store, clock } = createStore();
      const created = await store.create(makeDocument());
      const beforeRaw = storage.getItem(key(created.id));
      const edited: CanonicalDocumentV1 = { ...created, title: "Edited offline" };
      const editedSnapshot = JSON.parse(JSON.stringify(edited));

      storage.failWrites = true;
      clock.value = "2026-12-29T09:30:00.000Z";
      const error = await captureStoreError(store.save(edited, 0));

      expect(error.code).toBe("StorageFailure");
      expect(error.cause).toBe(storage.writeError);
      expect(error.message).toContain("not saved");
      expect(storage.getItem(key(created.id))).toBe(beforeRaw);
      expect(edited).toEqual(editedSnapshot);
      expect(edited.title).toBe("Edited offline");
      await expect(store.load(created.id)).resolves.toEqual(created);

      storage.failWrites = false;
      clock.value = "2026-12-29T09:35:00.000Z";
      const retried = await store.save(edited, 0);

      expect(retried.revision).toBe(1);
      expect(retried.title).toBe("Edited offline");
      expect(retried.updatedAt).toBe("2026-12-29T09:35:00.000Z");
      await expect(store.load(created.id)).resolves.toEqual(retried);
    });
  });

  describe("storage read failures", () => {
    it("reports read failures as StorageFailure on load, list and create", async () => {
      const { store } = createStore();
      await store.create(makeDocument());
      storage.failReads = true;

      for (const call of [
        () => store.load("doc_store_test"),
        () => store.list(),
        () => store.create(makeDocument({ id: "doc_new" })),
      ]) {
        const error = await captureStoreError(call());
        expect(error.code).toBe("StorageFailure");
      }

      storage.failReads = false;
      storage.failKeys = true;
      const listError = await captureStoreError(store.list());
      expect(listError.code).toBe("StorageFailure");

      storage.failKeys = false;
      expect(storage.getItem(key("doc_new"))).toBeNull();
      await expect(store.list()).resolves.toHaveLength(1);
    });
  });

  describe("browser default storage", () => {
    it("uses window.localStorage when no storage is injected", async () => {
      window.localStorage.clear();
      try {
        const store = new LocalStorageDocumentStore({
          now: () => "2026-12-29T11:00:00.000Z",
        });
        const created = await store.create(makeDocument({ id: "doc_browser_default" }));

        expect(window.localStorage.getItem(key("doc_browser_default"))).toBe(
          serializeCanonicalDocumentV1(created),
        );
        await expect(store.list()).resolves.toEqual([
          {
            id: "doc_browser_default",
            title: "Store test",
            updatedAt: "2026-12-29T08:00:00.000Z",
            revision: 0,
          },
        ]);

        const saved = await store.save({ ...created, title: "Browser saved" }, 0);

        expect(saved.revision).toBe(1);
        expect(saved.updatedAt).toBe("2026-12-29T11:00:00.000Z");
        await expect(store.load("doc_browser_default")).resolves.toEqual(saved);
      } finally {
        window.localStorage.clear();
      }
    });
  });
});
