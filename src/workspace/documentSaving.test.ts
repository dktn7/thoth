import { describe, expect, it } from "vitest";
import type { CanonicalDocumentV1 } from "@/document";
import {
  LocalStorageDocumentStore,
  type DocumentStore,
  type StorageLike,
} from "@/persistence";
import {
  createBlankDocument,
  documentsHaveSameContent,
  saveDocument,
} from "./documentLifecycle";

class MemoryStorage implements StorageLike {
  private readonly entries = new Map<string, string>();
  failWrites = false;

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
    if (this.failWrites) {
      throw new Error("Quota exceeded while writing.");
    }
    this.entries.set(key, value);
  }

  remove(key: string): void {
    this.entries.delete(key);
  }
}

const key = (id: string) => `thoth.document.v1.${id}`;
const CREATED_AT = "2026-12-29T12:00:00.000Z";

async function createTestDocument() {
  const storage = new MemoryStorage();
  const clock = { value: CREATED_AT };
  const store = new LocalStorageDocumentStore({ storage, now: () => clock.value });
  let tokens = 0;
  const created = await createBlankDocument({
    store,
    newToken: () => `saving_test_${++tokens}`,
    now: () => CREATED_AT,
  });
  return { storage, clock, store, created };
}

describe("document saving use case", () => {
  it("saves title and block edits with a revision increment and canonical-only JSON", async () => {
    const { storage, clock, store, created } = await createTestDocument();
    const edited: CanonicalDocumentV1 = {
      ...created,
      title: "Weekly notes",
      blocks: [
        { id: "blk_heading", type: "heading", level: 2, text: "Agenda" },
        { id: "blk_first", type: "paragraph", text: "First item" },
      ],
    };
    clock.value = "2026-12-29T12:30:00.000Z";

    const result = await saveDocument({ store, document: edited });

    expect(result.status).toBe("saved");
    if (result.status !== "saved") {
      return;
    }
    const saved = result.document;
    expect(saved).toEqual({
      ...edited,
      revision: 1,
      updatedAt: "2026-12-29T12:30:00.000Z",
    });
    expect(saved.id).toBe(created.id);
    expect(saved.createdAt).toBe(CREATED_AT);
    expect(saved.pageSettings).toEqual(created.pageSettings);
    expect(saved.blocks.map((block) => block.id)).toEqual(["blk_heading", "blk_first"]);

    const raw = storage.getItem(key(created.id)) as string;
    expect(JSON.parse(raw)).toEqual(saved);
    expect(raw.toLowerCase()).not.toContain("blocknote");
    expect(raw.toLowerCase()).not.toContain("prosemirror");
    expect(raw).not.toMatch(/<[a-z!/][^>]*>/i);
    await expect(store.load(created.id)).resolves.toEqual(saved);
  });

  it("returns Conflict for a stale revision and leaves stored and in-memory edits intact", async () => {
    const { storage, clock, store, created } = await createTestDocument();
    clock.value = "2026-12-29T12:10:00.000Z";
    const first = await saveDocument({ store, document: { ...created, title: "Saved first" } });
    expect(first.status).toBe("saved");
    const storedAfterFirst = storage.getItem(key(created.id));
    const stale: CanonicalDocumentV1 = { ...created, title: "Stale edit" };

    const result = await saveDocument({ store, document: stale });

    expect(result.status).toBe("conflict");
    if (result.status === "conflict") {
      expect(result.message).toContain("Revision conflict");
    }
    expect(storage.getItem(key(created.id))).toBe(storedAfterFirst);
    expect(stale.revision).toBe(0);
    expect(stale.title).toBe("Stale edit");
    await expect(store.load(created.id)).resolves.toMatchObject({
      revision: 1,
      title: "Saved first",
    });
  });

  it("returns Conflict when the saved document no longer exists and writes nothing", async () => {
    const { storage, store, created } = await createTestDocument();
    storage.remove(key(created.id));

    const result = await saveDocument({ store, document: { ...created, title: "Orphan edit" } });

    expect(result.status).toBe("conflict");
    if (result.status === "conflict") {
      expect(result.message).toContain("no longer exists");
    }
    expect(storage.length).toBe(0);
  });

  it("returns SaveFailed for a write failure and allows a retry with the same edits", async () => {
    const { storage, clock, store, created } = await createTestDocument();
    const before = storage.getItem(key(created.id));
    const edited: CanonicalDocumentV1 = { ...created, title: "Written offline" };
    storage.failWrites = true;
    clock.value = "2026-12-29T12:20:00.000Z";

    const failed = await saveDocument({ store, document: edited });

    expect(failed.status).toBe("save-failed");
    if (failed.status === "save-failed") {
      expect(failed.message).toContain("not saved");
    }
    expect(storage.getItem(key(created.id))).toBe(before);
    expect(edited.revision).toBe(0);
    expect(edited.title).toBe("Written offline");

    storage.failWrites = false;
    clock.value = "2026-12-29T12:25:00.000Z";
    const retried = await saveDocument({ store, document: edited });

    expect(retried.status).toBe("saved");
    if (retried.status === "saved") {
      expect(retried.document.revision).toBe(1);
      expect(retried.document.title).toBe("Written offline");
      expect(retried.document.updatedAt).toBe("2026-12-29T12:25:00.000Z");
    }
    await expect(store.load(created.id)).resolves.toEqual(
      retried.status === "saved" ? retried.document : null,
    );
  });

  it("returns SaveFailed for an invalid document without writing", async () => {
    const { storage, store, created } = await createTestDocument();
    const before = storage.getItem(key(created.id));
    const invalid = { ...created, revision: -1 } as CanonicalDocumentV1;

    const result = await saveDocument({ store, document: invalid });

    expect(result.status).toBe("save-failed");
    if (result.status === "save-failed") {
      expect(result.message).toContain("not valid");
    }
    expect(storage.getItem(key(created.id))).toBe(before);
    await expect(store.load(created.id)).resolves.toEqual(created);
  });

  it("returns SaveFailed when the store throws an unexpected error", async () => {
    const { created } = await createTestDocument();
    const failingStore: DocumentStore = {
      list: async () => [],
      load: async () => null,
      create: async (document) => document,
      save: async () => {
        throw new Error("Unexpected failure");
      },
    };

    const result = await saveDocument({ store: failingStore, document: created });

    expect(result).toEqual({
      status: "save-failed",
      message: "The document could not be saved. It was not saved.",
    });
  });
});

describe("documentsHaveSameContent", () => {
  const base: Pick<CanonicalDocumentV1, "title" | "blocks"> = {
    title: "Same title",
    blocks: [
      { id: "blk_one", type: "heading", level: 2, text: "Heading" },
      { id: "blk_two", type: "paragraph", text: "Body" },
    ],
  };

  it("compares title and block content in order", () => {
    expect(
      documentsHaveSameContent(base, {
        title: "Same title",
        blocks: base.blocks.map((block) => ({ ...block })),
      }),
    ).toBe(true);
    expect(documentsHaveSameContent(base, { title: "Other title", blocks: base.blocks })).toBe(
      false,
    );
    expect(
      documentsHaveSameContent(base, {
        title: base.title,
        blocks: [{ ...base.blocks[0], text: "Changed" }, base.blocks[1]],
      }),
    ).toBe(false);
    expect(
      documentsHaveSameContent(base, {
        title: base.title,
        blocks: [
          { id: "blk_one", type: "heading", level: 3, text: "Heading" },
          base.blocks[1],
        ],
      }),
    ).toBe(false);
    expect(
      documentsHaveSameContent(base, { title: base.title, blocks: [base.blocks[0]] }),
    ).toBe(false);
    expect(
      documentsHaveSameContent(base, {
        title: base.title,
        blocks: [base.blocks[1], base.blocks[0]],
      }),
    ).toBe(false);
  });
});
