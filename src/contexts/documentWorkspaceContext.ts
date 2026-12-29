import { createContext, useContext } from "react";
import type { CanonicalBlockV1, CanonicalDocumentV1 } from "@/document";
import type { DocumentListItem } from "@/workspace";

/** Save states shown to the user in the first slice. */
export type SaveStatus = "saved" | "unsaved" | "saving" | "save-failed" | "conflict";

export type SaveStatusLabel =
  | "Saved"
  | "Unsaved changes"
  | "Saving"
  | "Save failed"
  | "Conflict";

/** Internal save outcome. "unsaved" is derived from unsaved edits. */
export type SaveOutcome = "saved" | "saving" | "save-failed" | "conflict";

export type DocumentListStatus = "loading" | "ready" | "failed";

export type BlockScrollRequest = {
  blockId: string;
  /** Changes on each request so repeated clicks on one heading scroll again. */
  token: number;
};

export type DocumentWorkspaceValue = {
  documents: DocumentListItem[];
  listStatus: DocumentListStatus;
  listError: string | null;
  activeDocument: CanonicalDocumentV1 | null;
  activeDocumentId: string | null;
  /** Changes when a document is opened or created, so the editor starts fresh. */
  sessionId: number;
  status: SaveStatus;
  statusLabel: SaveStatusLabel | null;
  isDirty: boolean;
  canSave: boolean;
  saveMessage: string | null;
  unsupportedReason: string | null;
  /** Latest Outline navigation request, handled by the editor surface. */
  blockScrollRequest: BlockScrollRequest | null;
  refreshDocuments: () => Promise<void>;
  createDocument: () => Promise<void>;
  /** Open the three-page sample document, stored first if it is not saved yet. */
  openSampleDocument: () => Promise<void>;
  openDocumentById: (id: string) => Promise<void>;
  updateTitle: (title: string) => void;
  applyEditorBlocks: (blocks: CanonicalBlockV1[]) => void;
  reportUnsupportedEditorContent: (reason: string) => void;
  saveActiveDocument: () => Promise<void>;
  createEmptyBlockId: () => string;
  requestBlockScroll: (blockId: string) => void;
};

export const DocumentWorkspaceContext = createContext<DocumentWorkspaceValue | null>(null);

export function useDocumentWorkspace(): DocumentWorkspaceValue {
  const value = useContext(DocumentWorkspaceContext);
  if (!value) {
    throw new Error("useDocumentWorkspace must be used inside DocumentWorkspaceProvider.");
  }
  return value;
}
