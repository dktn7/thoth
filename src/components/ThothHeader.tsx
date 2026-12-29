import { useState, type ElementType } from "react";
import thothLogo from "@/assets/thoth-logo.jpg";
import { Save, Download, Settings, Search } from "lucide-react";
import { useDocumentWorkspace, type SaveStatus } from "@/contexts/documentWorkspaceContext";
import { requestPrintToPdf } from "@/export";

const STATUS_TEXT_CLASS: Record<SaveStatus, string> = {
  saved: "text-muted-foreground",
  unsaved: "text-foreground",
  saving: "text-muted-foreground",
  "save-failed": "text-destructive",
  conflict: "text-destructive",
};

const ThothHeader = () => {
  const {
    activeDocument,
    canSave,
    isDirty,
    saveActiveDocument,
    status,
    statusLabel,
    unsupportedReason,
  } = useDocumentWorkspace();
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const canExport = Boolean(activeDocument) && unsupportedReason === null;
  const exportTitle = !activeDocument
    ? "No document is open"
    : unsupportedReason
      ? "Remove unsupported content before you export"
      : "Export with the browser print dialog. Choose Save as PDF.";

  const handleExport = async () => {
    setExportMessage(null);
    const result = await requestPrintToPdf();
    if (result.status === "unavailable") {
      setExportMessage(result.message);
    }
  };

  const saveTitle = !activeDocument
    ? "No document is open"
    : status === "saving"
      ? "Saving…"
      : status === "conflict"
        ? "Reload the saved copy before you save again"
        : unsupportedReason
          ? "Remove unsupported content before you save"
          : !isDirty
            ? "No unsaved changes"
            : "Save document";

  return (
    <header className="h-12 flex items-center justify-between px-4 glass-panel border-b z-50">
      <div className="flex items-center gap-3">
        <img src={thothLogo} alt="THOTH Logo" className="h-7 w-7 rounded" />
        <span className="font-display font-semibold text-sm tracking-wide text-foreground">
          THOTH
        </span>
        <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-sm uppercase tracking-widest">
          Studio
        </span>
      </div>

      <div className="flex items-center gap-2">
        {exportMessage && (
          <span role="alert" className="text-xs font-medium mr-1 text-destructive">
            {exportMessage}
          </span>
        )}
        {statusLabel && (
          <span
            role="status"
            aria-live="polite"
            className={`text-xs font-medium mr-1 ${STATUS_TEXT_CLASS[status]}`}
          >
            {statusLabel}
          </span>
        )}
        <div className="flex items-center gap-1">
          <HeaderButton
            icon={Search}
            label="Search"
            title="Search is not available in this slice"
            disabled
          />
          <HeaderButton
            icon={Save}
            label="Save document"
            title={saveTitle}
            onClick={() => {
              void saveActiveDocument();
            }}
            disabled={!canSave}
          />
          <HeaderButton
            icon={Download}
            label="Export"
            title={exportTitle}
            onClick={() => {
              void handleExport();
            }}
            disabled={!canExport}
          />
          <HeaderButton
            icon={Settings}
            label="Settings"
            title="Settings is not available in this slice"
            disabled
          />
        </div>
      </div>
    </header>
  );
};

type HeaderButtonProps = {
  icon: ElementType;
  label: string;
  title?: string;
  onClick?: () => void;
  disabled?: boolean;
};

const HeaderButton = ({
  icon: Icon,
  label,
  title,
  onClick,
  disabled = false,
}: HeaderButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={title ?? label}
    className="h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
  >
    <Icon size={16} strokeWidth={1.5} />
  </button>
);

export default ThothHeader;
