import type { HeadingBlockV1 } from "@/document";
import { useDocumentWorkspace } from "@/contexts/documentWorkspaceContext";

const INDENT_CLASS: Record<HeadingBlockV1["level"], string> = {
  1: "pl-2",
  2: "pl-4",
  3: "pl-6",
};

/**
 * Outline of headings in reading order. It is a navigation aid built from
 * the canonical document, not a page preview and never a page count source.
 */
const DocumentOutline = () => {
  const { activeDocument, requestBlockScroll } = useDocumentWorkspace();

  const headings = activeDocument
    ? activeDocument.blocks.filter((block): block is HeadingBlockV1 => block.type === "heading")
    : [];

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className="px-3 py-2.5 border-b flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Outline
        </h3>
        {activeDocument && (
          <span className="text-[10px] text-muted-foreground" aria-hidden="true">
            {headings.length}
          </span>
        )}
      </div>

      <nav aria-label="Document outline" className="flex-1 min-h-0 overflow-y-auto p-2">
        {!activeDocument && (
          <p className="px-2 py-1 text-xs text-muted-foreground">No document is open.</p>
        )}
        {activeDocument && headings.length === 0 && (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            No headings yet. Type #, ## or ### followed by a space to add one.
          </p>
        )}
        {headings.length > 0 && (
          <ul className="space-y-0.5">
            {headings.map((heading) => {
              const text = heading.text.trim();
              return (
                <li key={heading.id}>
                  <button
                    type="button"
                    onClick={() => requestBlockScroll(heading.id)}
                    title={text.length > 0 ? heading.text : "Empty heading"}
                    className={`w-full text-left pr-2 py-1 rounded-md text-xs leading-snug hover:bg-muted/60 transition-colors ${INDENT_CLASS[heading.level]}`}
                  >
                    <span className={text.length > 0 ? "text-foreground" : "italic text-muted-foreground"}>
                      {text.length > 0 ? heading.text : "Empty heading"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </div>
  );
};

export default DocumentOutline;
