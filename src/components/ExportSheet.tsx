import { useState } from "react";
import { parseBackup } from "../backup";
import { leadsCsv, leadsFilename, orderLinesCsv, orderLinesFilename } from "../csv";
import { backupFilename, downloadText } from "../download";
import type { Lead } from "../types";
import { Sheet } from "./Sheet";

export function ExportSheet({
  showName,
  leads,
  onClose,
  onBackup,
  onRestore,
  onToast,
}: {
  showName: string;
  leads: Lead[];
  onClose: () => void;
  onBackup: () => Promise<string>;
  onRestore: (raw: string) => Promise<{ ok: true; leadCount: number; photoCount: number } | { ok: false; message: string }>;
  onToast: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ raw: string; leadCount: number; photoCount: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <Sheet title="Export & backup" onClose={onClose}>
      <p className="sheet-note">Leads live on this device. Export before you switch phones.</p>
      <h3 className="sheet-kicker">This show</h3>
      <p className="sheet-show">{showName}</p>
      <div className="sheet-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            downloadText(leadsFilename(showName), leadsCsv(showName, leads), "text/csv;charset=utf-8");
            onToast("Leads CSV downloaded");
          }}
        >
          Export Leads CSV
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            downloadText(orderLinesFilename(showName), orderLinesCsv(showName, leads), "text/csv;charset=utf-8");
            onToast("Order lines CSV downloaded");
          }}
        >
          Export Order Lines CSV
        </button>
      </div>
      <p className="sheet-note">One row per buyer, then one row per style. UTF-8, so Excel and Google Sheets open Korean and English cleanly.</p>
      <h3 className="sheet-kicker">All shows</h3>
      <div className="sheet-actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onBackup()
              .then((json) => {
                downloadText(backupFilename(), json, "application/json;charset=utf-8");
                onToast("JSON backup downloaded");
              })
              .catch(() => onToast("Couldn't build the backup."))
              .finally(() => setBusy(false));
          }}
        >
          {busy ? "Preparing backup…" : "Download JSON backup"}
        </button>
        <label className="btn btn-secondary">
          Restore JSON backup
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void file.text().then((raw) => {
                const result = parseBackup(raw);
                if (!result.ok) {
                  setPending(null);
                  setError(result.message);
                  return;
                }
                setError(null);
                setPending({
                  raw,
                  leadCount: result.value.leadCount,
                  photoCount: result.value.photoCount,
                });
              });
            }}
          />
        </label>
      </div>
      <p className="sheet-note">Moves buyers, styles, and badge photos between phone, iPad, and desktop.</p>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {pending ? (
        <div className="confirm-box">
          <p>
            Replace everything on this device with {pending.leadCount} {pending.leadCount === 1 ? "lead" : "leads"}
            {pending.photoCount ? ` and ${pending.photoCount} ${pending.photoCount === 1 ? "photo" : "photos"}` : ""}?
          </p>
          <div className="sheet-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void onRestore(pending.raw).then((result) => {
                  if (!result.ok) {
                    setError(result.message);
                    return;
                  }
                  onToast("Backup restored");
                  onClose();
                });
              }}
            >
              Replace data
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
