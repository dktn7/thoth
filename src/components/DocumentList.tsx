import { FileText, Plus } from "lucide-react";
import { useDocumentWorkspace } from "@/contexts/documentWorkspaceContext";

/**
 * Minimal saved-document list and creation control for the first slice.
 * It lists canonical documents from local storage. It does not reorder
 * document content and does not show page tiles.
 */
const DocumentList = () => {
  const {
    documents,
    activeDocumentId,
    listStatus,
    listError,
    refreshDocuments,
    createDocument,
    openSampleDocument,
    openDocumentById,
    status,
  } = useDocumentWorkspace();
  const busy = status === "saving";

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className="px-3 py-2.5 border-b flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Documents
        </h3>
        <button
          type="button"
          onClick={() => {
            void createDocument();
          }}
          disabled={busy}
          className="h-6 px-2 flex items-center gap-1 rounded-md text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus size={12} />
          <span>New</span>
          <span className="sr-only"> document</span>
        </button>
      </div>

      <div className="px-2 pt-2">
        <button
          type="button"
          onClick={() => {
            void openSampleDocument();
          }}
          disabled={busy}
          className="w-full h-7 px-2 flex items-center justify-center gap-1.5 rounded-md border border-dashed text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <FileText size={11} />
          <span>Open three-page sample</span>
        </button>
      </div>

      {listError && (
        <div
          role="alert"
          className="mx-2 mt-2 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1.5 text-[11px] text-destructive"
        >
          <p>{listError}</p>
          <button
            type="button"
            onClick={() => {
              void refreshDocuments();
            }}
            className="mt-1 font-medium underline underline-offset-2"
          >
            Reload list
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-0.5">
        {listStatus === "loading" && documents.length === 0 && (
          <p className="px-2 py-1 text-xs text-muted-foreground">Loading…</p>
        )}
        {listStatus !== "loading" && documents.length === 0 && !listError && (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            No saved documents yet. Use New to create one.
          </p>
        )}
        {documents.map((document) => {
          const isActive = document.id === activeDocumentId;
          return (
            <button
              key={document.id}
              type="button"
              onClick={() => {
                void openDocumentById(document.id);
              }}
              disabled={busy}
              aria-current={isActive ? "true" : undefined}
              title={document.displayTitle}
              className={`w-full flex items-center gap-2 p-2 rounded-md text-left border transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                isActive
                  ? "border-primary bg-primary/5 shadow-[0_0_8px_hsl(107_82%_69%/0.15)]"
                  : "border-transparent hover:border-border hover:bg-muted/50"
              }`}
            >
              <span
                className={`w-8 h-10 rounded-sm border bg-card flex items-center justify-center flex-shrink-0 ${
                  isActive ? "border-primary/40" : ""
                }`}
              >
                <FileText
                  size={14}
                  className={isActive ? "text-primary" : "text-muted-foreground"}
                  strokeWidth={1}
                />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-medium text-foreground truncate">
                  {document.displayTitle}
                </span>
                <span className="block text-[10px] text-muted-foreground">Saved locally</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default DocumentList;
