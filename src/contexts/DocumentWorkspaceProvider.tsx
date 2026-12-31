import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  createBlockId,
  parseCanonicalDocumentV1,
  threePageFixture,
  type CanonicalBlockV1,
  type CanonicalDocumentV1,
} from "@/document";
import { DocumentStoreError, LocalStorageDocumentStore, type DocumentStore } from "@/persistence";
import {
  createBlankDocument,
  documentsHaveSameContent,
  listDocuments,
  openDocument,
  saveDocument,
  type DocumentListItem,
} from "@/workspace";
import {
  DocumentWorkspaceContext,
  type BlockScrollRequest,
  type DocumentListStatus,
  type DocumentWorkspaceValue,
  type SaveOutcome,
  type SaveStatus,
  type SaveStatusLabel,
} from "./documentWorkspaceContext";

/**
 * Workspace state for the first slice: local document list, the active
 * canonical document, unsaved edits and honest save states.
 *
 * The provider speaks canonical documents only. BlockNote data stays inside
 * the editor adapter, and storage keys stay behind the DocumentStore port.
 */

export type DocumentWorkspaceProviderProps = {
  children: ReactNode;
  /** Optional store seam. Defaults to the browser local-storage adapter. */
  store?: DocumentStore;
  /** Optional ID token seam. Defaults to a browser token generator. */
  newToken?: () => string;
  /** Optional clock seam. Defaults to the current time as ISO 8601. */
  now?: () => string;
};

const UNSAVED_DISCARD_MESSAGE =
  "You have unsaved changes. If you continue, these changes will be lost.";

const STATUS_LABELS: Record<SaveStatus, SaveStatusLabel> = {
  saved: "Saved",
  unsaved: "Unsaved changes",
  saving: "Saving",
  "save-failed": "Save failed",
  conflict: "Conflict",
};

function createBrowserToken(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.slice(0, 12);
}

function describeError(error: unknown, fallback: string): string {
  if (error instanceof DocumentStoreError && error.message.length > 0) {
    return error.message;
  }
  return fallback;
}

function confirmDiscard(): boolean {
  if (typeof window === "undefined" || typeof window.confirm !== "function") {
    return true;
  }
  return window.confirm(UNSAVED_DISCARD_MESSAGE);
}

export const DocumentWorkspaceProvider = ({
  children,
  store: providedStore,
  newToken: providedNewToken,
  now: providedNow,
}: DocumentWorkspaceProviderProps) => {
  const [store] = useState<DocumentStore>(() => providedStore ?? new LocalStorageDocumentStore());
  const newToken = useMemo(() => providedNewToken ?? createBrowserToken, [providedNewToken]);
  const now = useMemo(() => providedNow ?? (() => new Date().toISOString()), [providedNow]);

  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [listStatus, setListStatus] = useState<DocumentListStatus>("loading");
  const [listError, setListError] = useState<string | null>(null);
  const [activeDocument, setActiveDocument] = useState<CanonicalDocumentV1 | null>(null);
  const [savedDocument, setSavedDocument] = useState<CanonicalDocumentV1 | null>(null);
  const [sessionId, setSessionId] = useState(0);
  const [saveOutcome, setSaveOutcome] = useState<SaveOutcome>("saved");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [unsupportedReason, setUnsupportedReason] = useState<string | null>(null);
  const [blockScrollRequest, setBlockScrollRequest] = useState<BlockScrollRequest | null>(null);
  const savingRef = useRef(false);
  const scrollTokenRef = useRef(0);

  const activateDocument = useCallback((document: CanonicalDocumentV1) => {
    setActiveDocument(document);
    setSavedDocument(document);
    setSessionId((value) => value + 1);
    setSaveOutcome("saved");
    setSaveMessage(null);
    setUnsupportedReason(null);
    setBlockScrollRequest(null);
    setListError(null);
  }, []);

  // Load the saved list once. If saved documents exist, open the newest one.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const items = await listDocuments(store);
        if (cancelled) {
          return;
        }
        setDocuments(items);
        setListError(null);
        setListStatus("ready");
        if (items.length === 0) {
          return;
        }
        const newest = await openDocument(store, items[0].id);
        if (cancelled || !newest) {
          return;
        }
        activateDocument(newest);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setListError(describeError(error, "The document list could not be loaded."));
        setListStatus("failed");
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [store, activateDocument]);

  const refreshDocuments = useCallback(async () => {
    setListStatus("loading");
    try {
      const items = await listDocuments(store);
      setDocuments(items);
      setListError(null);
      setListStatus("ready");
    } catch (error) {
      setListError(describeError(error, "The document list could not be loaded."));
      setListStatus("failed");
    }
  }, [store]);

  const activeDocumentId = activeDocument?.id ?? null;
  const contentChanged = Boolean(
    activeDocument && savedDocument && !documentsHaveSameContent(savedDocument, activeDocument),
  );
  const isDirty = contentChanged || unsupportedReason !== null;

  let status: SaveStatus;
  if (saveOutcome === "saving") {
    status = "saving";
  } else if (saveOutcome === "conflict") {
    status = "conflict";
  } else if (isDirty) {
    status = saveOutcome === "save-failed" ? "save-failed" : "unsaved";
  } else {
    status = "saved";
  }
  const statusLabel = activeDocument ? STATUS_LABELS[status] : null;
  const canSave =
    Boolean(activeDocument) &&
    contentChanged &&
    unsupportedReason === null &&
    status !== "saving" &&
    status !== "conflict";

  // Warn before the tab closes or refreshes with unsaved changes.
  useEffect(() => {
    if (!isDirty) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const createDocument = useCallback(async () => {
    if (savingRef.current) {
      return;
    }
    if (isDirty && !confirmDiscard()) {
      return;
    }
    try {
      const created = await createBlankDocument({ store, newToken, now });
      activateDocument(created);
      await refreshDocuments();
    } catch (error) {
      setListError(describeError(error, "A new document could not be created."));
    }
  }, [activateDocument, isDirty, newToken, now, refreshDocuments, store]);

  const openSampleDocument = useCallback(async () => {
    if (savingRef.current) {
      return;
    }
    if (isDirty && !confirmDiscard()) {
      return;
    }
    try {
      const existing = await openDocument(store, threePageFixture.id);
      const sample = existing ?? (await store.create(threePageFixture));
      activateDocument(sample);
      await refreshDocuments();
    } catch (error) {
      setListError(describeError(error, "The sample document could not be opened."));
    }
  }, [activateDocument, isDirty, refreshDocuments, store]);

  const openDocumentById = useCallback(
    async (id: string) => {
      if (savingRef.current || id === activeDocumentId) {
        return;
      }
      if (isDirty && !confirmDiscard()) {
        return;
      }
      try {
        const loaded = await openDocument(store, id);
        if (!loaded) {
          setListError("The selected document no longer exists. Reload the list and try again.");
          return;
        }
        activateDocument(loaded);
      } catch (error) {
        setListError(describeError(error, "The document could not be opened."));
      }
    },
    [activateDocument, activeDocumentId, isDirty, store],
  );

  const updateTitle = useCallback((title: string) => {
    setActiveDocument((current) =>
      current && current.title !== title ? { ...current, title } : current,
    );
  }, []);

  const applyEditorBlocks = useCallback(
    (blocks: CanonicalBlockV1[]) => {
      if (!activeDocument) {
        return;
      }
      let validated: CanonicalDocumentV1;
      try {
        validated = parseCanonicalDocumentV1({ ...activeDocument, blocks });
      } catch {
        setUnsupportedReason("The editor content does not match the canonical document rules.");
        return;
      }
      setUnsupportedReason(null);
      setActiveDocument((current) => {
        if (!current || current.id !== validated.id) {
          return current;
        }
        return documentsHaveSameContent(current, validated) ? current : validated;
      });
    },
    [activeDocument],
  );

  const reportUnsupportedEditorContent = useCallback((reason: string) => {
    setUnsupportedReason((current) => (current === reason ? current : reason));
  }, []);

  const saveActiveDocument = useCallback(async () => {
    if (!activeDocument || !contentChanged || unsupportedReason !== null) {
      return;
    }
    if (savingRef.current || saveOutcome === "saving" || saveOutcome === "conflict") {
      return;
    }

    const snapshot = activeDocument;
    savingRef.current = true;
    setSaveOutcome("saving");
    setSaveMessage(null);

    try {
      const result = await saveDocument({ store, document: snapshot });
      if (result.status === "saved") {
        const saved = result.document;
        setSavedDocument(saved);
        setActiveDocument((current) => {
          if (!current || current.id !== snapshot.id) {
            return current;
          }
          // Edits made while the save was in flight stay in memory as unsaved changes.
          if (documentsHaveSameContent(snapshot, current)) {
            return saved;
          }
          return { ...current, revision: saved.revision, updatedAt: saved.updatedAt };
        });
        setSaveOutcome("saved");
        setSaveMessage(null);
        await refreshDocuments();
      } else if (result.status === "conflict") {
        setSaveOutcome("conflict");
        setSaveMessage(result.message);
      } else {
        setSaveOutcome("save-failed");
        setSaveMessage(result.message);
      }
    } catch {
      setSaveOutcome("save-failed");
      setSaveMessage("The document could not be saved. It was not saved.");
    } finally {
      savingRef.current = false;
    }
  }, [activeDocument, contentChanged, refreshDocuments, saveOutcome, store, unsupportedReason]);

  const createEmptyBlockId = useCallback(() => createBlockId(newToken), [newToken]);

  const requestBlockScroll = useCallback((blockId: string) => {
    scrollTokenRef.current += 1;
    setBlockScrollRequest({ blockId, token: scrollTokenRef.current });
  }, []);

  const value: DocumentWorkspaceValue = {
    documents,
    listStatus,
    listError,
    activeDocument,
    activeDocumentId,
    sessionId,
    status,
    statusLabel,
    isDirty,
    canSave,
    saveMessage,
    unsupportedReason,
    blockScrollRequest,
    refreshDocuments,
    createDocument,
    openSampleDocument,
    openDocumentById,
    updateTitle,
    applyEditorBlocks,
    reportUnsupportedEditorContent,
    saveActiveDocument,
    createEmptyBlockId,
    requestBlockScroll,
  };

  return (
    <DocumentWorkspaceContext.Provider value={value}>{children}</DocumentWorkspaceContext.Provider>
  );
};
