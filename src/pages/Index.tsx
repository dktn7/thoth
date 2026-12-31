import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import ThothHeader from "@/components/ThothHeader";
import DocumentList from "@/components/DocumentList";
import DocumentOutline from "@/components/DocumentOutline";
import PaperEditor from "@/components/PaperEditor";
import PagesPanel from "@/components/PagesPanel";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { DocumentWorkspaceProvider } from "@/contexts/DocumentWorkspaceProvider";

const ResizeHandle = () => (
  <PanelResizeHandle className="w-px bg-border hover:bg-primary/30 transition-colors data-[resize-handle-active]:bg-primary/50" />
);

const Index = () => {
  return (
    <DocumentWorkspaceProvider>
      <div className="h-screen flex flex-col overflow-hidden">
        <ThothHeader />
        <WorkspaceProvider>
          <PanelGroup direction="horizontal" className="flex-1">
            <Panel defaultSize={17} minSize={12} maxSize={28}>
              <div className="h-full flex flex-col glass-panel">
                <div className="basis-[45%] min-h-0 flex flex-col border-b">
                  <DocumentList />
                </div>
                <div className="basis-[55%] min-h-0 flex flex-col">
                  <DocumentOutline />
                </div>
              </div>
            </Panel>
            <ResizeHandle />
            <Panel defaultSize={56} minSize={30}>
              <PaperEditor />
            </Panel>
            <ResizeHandle />
            <Panel defaultSize={27} minSize={20} maxSize={42}>
              <PagesPanel />
            </Panel>
          </PanelGroup>
        </WorkspaceProvider>
      </div>
    </DocumentWorkspaceProvider>
  );
};

export default Index;
