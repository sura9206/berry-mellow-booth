import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { BuyerList } from "./components/BuyerList";
import { EmptyDetail, LeadEditor } from "./components/LeadEditor";
import { ExportSheet } from "./components/ExportSheet";
import { Header } from "./components/Header";
import { ShowSheet } from "./components/ShowSheet";
import { nextStatus } from "./labels";
import { useBooth } from "./useBooth";
import { useOnlineStatus } from "./useOnline";

export function App() {
  const booth = useBooth();
  const { online, swActive } = useOnlineStatus();
  const [showSheet, setShowSheet] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const closeShow = useCallback(() => setShowSheet(false), []);
  const closeExport = useCallback(() => setExportOpen(false), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!booth.ready || !booth.activeShow) {
    return (
      <div className="boot">
        <p className="eyebrow">Booth book</p>
        <h1>Berry Mellow</h1>
      </div>
    );
  }

  const show = booth.activeShow;
  const showLeads = booth.leads.filter((lead) => lead.showId === show.id);
  const screen = booth.selected ? "editor" : "list";

  function createLead() {
    let id = "";
    flushSync(() => {
      id = booth.createLead();
    });
    document.getElementById(`${id}-boutique`)?.focus();
  }

  return (
    <div className="app" data-storage={booth.storage} data-save-gen={booth.saveGen} data-save-state={booth.saveState}>
      <Header
        showName={show.name}
        online={online}
        swActive={swActive}
        onShow={() => setShowSheet(true)}
        onExport={() => setExportOpen(true)}
      />
      <div className="workspace" data-screen={screen}>
        <BuyerList
          leads={showLeads}
          visibleLeads={booth.visibleLeads}
          metrics={booth.metrics}
          filter={booth.filter}
          query={booth.query}
          selectedId={booth.selected?.id ?? null}
          photoVersion={booth.photoVersion}
          getPhoto={booth.getPhoto}
          onQuery={booth.setQuery}
          onFilter={booth.setFilter}
          onOpen={booth.selectLead}
          onCycle={(lead) => booth.patchLead(lead.id, { status: nextStatus(lead.status) })}
          onCreate={createLead}
        />
        {booth.selected ? (
          <LeadEditor
            lead={booth.selected}
            leads={booth.leads}
            showName={show.name}
            recentStyles={booth.recentStyles}
            saveState={booth.saveState}
            photoVersion={booth.photoVersion}
            autoFocus={!booth.selected.boutique}
            getPhoto={booth.getPhoto}
            onBack={() => booth.selectLead(null)}
            onPatch={(patch) => booth.patchLead(booth.selected?.id ?? "", patch)}
            onDelete={() => booth.deleteLead(booth.selected?.id ?? "")}
            onRememberStyle={(styleNumber) => booth.rememberStyle(booth.selected?.showId ?? show.id, styleNumber)}
            onAttachPhoto={(file) => booth.attachPhoto(booth.selected?.id ?? "", file)}
            onRemovePhoto={() => booth.removePhoto(booth.selected?.id ?? "")}
            onToast={setToast}
          />
        ) : (
          <EmptyDetail />
        )}
      </div>
      {showSheet ? (
        <ShowSheet
          shows={booth.shows}
          leads={booth.leads}
          activeId={show.id}
          onSelect={(id) => {
            booth.setActiveShow(id);
            setShowSheet(false);
          }}
          onAdd={booth.addShow}
          onRemove={booth.removeShow}
          onClose={closeShow}
        />
      ) : null}
      {exportOpen ? (
        <ExportSheet
          showName={show.name}
          leads={showLeads}
          onClose={closeExport}
          onBackup={booth.makeBackup}
          onRestore={booth.restoreBackup}
          onToast={setToast}
        />
      ) : null}
      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
