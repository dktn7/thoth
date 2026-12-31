import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { locales } from "@blocknote/core";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  canonicalDocumentToEditorInitialContent,
  editorBlocksToCanonicalBlocks,
  sliceBlockNoteSchema,
} from "@/editor";
import type { CanonicalDocumentV1 } from "@/document";
import { useDocumentWorkspace } from "@/contexts/documentWorkspaceContext";

const EDITOR_DICTIONARY = {
  ...locales.en,
  placeholders: {
    ...locales.en.placeholders,
    default: "Start writing…",
  },
};

/**
 * Owns one BlockNote editor instance for one opened document. It is keyed by
 * the workspace session, so saving does not remount the editor and undo
 * history stays intact. Opening another document starts a fresh editor.
 */
const EditorSurface = ({ initialDocument }: { initialDocument: CanonicalDocumentV1 }) => {
  const { applyEditorBlocks, reportUnsupportedEditorContent, createEmptyBlockId, blockScrollRequest } =
    useDocumentWorkspace();
  const applyBlocksRef = useRef(applyEditorBlocks);
  const reportUnsupportedRef = useRef(reportUnsupportedEditorContent);
  applyBlocksRef.current = applyEditorBlocks;
  reportUnsupportedRef.current = reportUnsupportedEditorContent;
  const editorHostRef = useRef<HTMLDivElement>(null);

  const [initialContent] = useState(() =>
    canonicalDocumentToEditorInitialContent(initialDocument, { createEmptyBlockId }),
  );

  const editor = useCreateBlockNote({
    schema: sliceBlockNoteSchema,
    trailingBlock: false,
    dictionary: EDITOR_DICTIONARY,
    initialContent,
  });

  const handleChange = useCallback(() => {
    const conversion = editorBlocksToCanonicalBlocks(editor.document, initialDocument.id);
    if (conversion.status === "ok") {
      applyBlocksRef.current(conversion.blocks);
    } else {
      reportUnsupportedRef.current(conversion.reason);
    }
  }, [editor, initialDocument.id]);

  // Outline navigation: scroll the editor to the requested block. The DOM
  // lookup stays inside this editor surface, not in the Outline component.
  useEffect(() => {
    if (!blockScrollRequest) {
      return;
    }
    const host = editorHostRef.current;
    if (!host) {
      return;
    }
    const containers = host.querySelectorAll('[data-node-type="blockContainer"]');
    for (const container of Array.from(containers)) {
      if (container.getAttribute("data-id") === blockScrollRequest.blockId) {
        if (typeof container.scrollIntoView === "function") {
          container.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        break;
      }
    }
  }, [blockScrollRequest]);

  return (
    <div ref={editorHostRef}>
      <BlockNoteView
        editor={editor}
        theme="light"
        onChange={handleChange}
        formattingToolbar={false}
        linkToolbar={false}
        slashMenu={false}
        sideMenu={false}
        filePanel={false}
        tableHandles={false}
        emojiPicker={false}
      />
    </div>
  );
};

const PaperEditor = () => {
  const {
    activeDocument,
    sessionId,
    listStatus,
    createDocument,
    updateTitle,
    unsupportedReason,
    saveMessage,
    status,
  } = useDocumentWorkspace();

  if (!activeDocument) {
    const loading = listStatus === "loading";
    return (
      <div className="h-full flex items-center justify-center bg-muted/30 p-8">
        <div className="max-w-sm text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {loading ? "Loading documents…" : "No document is open"}
          </h2>
          {!loading && (
            <>
              <p className="text-sm text-muted-foreground">
                Create a new document or open a saved one from the Documents panel.
              </p>
              <button
                type="button"
                onClick={() => {
                  void createDocument();
                }}
                className="inline-flex items-center justify-center h-8 px-3 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                New document
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const alerts: string[] = [];
  if (unsupportedReason) {
    alerts.push(`This content cannot be saved: ${unsupportedReason}`);
  }
  if (status === "conflict" && saveMessage) {
    alerts.push(
      `${saveMessage} Your edits were not saved and stay in this tab. Reload the page to open the saved copy.`,
    );
  } else if (status === "save-failed" && saveMessage) {
    alerts.push(saveMessage);
  }

  return (
    <div className="h-full overflow-y-auto bg-muted/30 p-8">
      <div className="w-full max-w-[720px] mx-auto min-h-[calc(100vh-8rem)] thoth-paper rounded-lg pb-2">
        <div className="px-8 pt-6">
          <label htmlFor="document-title" className="sr-only">
            Document title
          </label>
          <input
            id="document-title"
            name="title"
            type="text"
            value={activeDocument.title}
            onChange={(event) => updateTitle(event.target.value)}
            placeholder="Untitled document"
            autoComplete="off"
            className="w-full bg-transparent font-display text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/60 border-b border-transparent focus:border-border pb-1"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Plain text only. Type #, ## or ### followed by a space to make a heading.
          </p>
          {alerts.map((message, index) => (
            <div
              key={index}
              role="alert"
              className="mt-3 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {message}
            </div>
          ))}
        </div>
        <EditorSurface key={sessionId} initialDocument={activeDocument} />
      </div>
    </div>
  );
};

export default PaperEditor;
