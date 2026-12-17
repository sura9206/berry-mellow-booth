import { useEffect, useState, type ChangeEvent } from "react";
import type { StoredPhoto } from "../types";
import { usePhotoUrl } from "../usePhotoUrl";

export function PhotoField({
  photoId,
  photoVersion,
  getPhoto,
  onFile,
  onRemove,
}: {
  photoId: string | null;
  photoVersion: number;
  getPhoto: (id: string) => Promise<StoredPhoto | null>;
  onFile: (file: Blob) => Promise<void>;
  onRemove: () => void;
}) {
  const url = usePhotoUrl(photoId, photoVersion, getPhoto);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await onFile(file);
    } catch {
      setError("Couldn't use that photo. Try another shot.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="photo-field">
      <span className="field-label">Badge / business card</span>
      {url ? (
        <button type="button" className="photo-thumb" onClick={() => setOpen(true)}>
          <img src={url} alt="Badge or business card" />
          <span>View photo</span>
        </button>
      ) : null}
      <div className="photo-actions">
        <label className="btn btn-secondary">
          {busy ? "Working…" : url ? "Retake photo" : "Snap badge / card"}
          <input type="file" accept="image/*" capture="environment" hidden disabled={busy} onChange={onChange} />
        </label>
        {url ? (
          <button type="button" className="text-btn danger" onClick={onRemove}>
            Remove photo
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="field-hint">Optional. Saved on this device with the lead.</p>
      )}
      {open && url ? (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Badge or business card" onClick={() => setOpen(false)}>
          <img src={url} alt="Badge or business card, full size" onClick={(event) => event.stopPropagation()} />
          <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      ) : null}
    </div>
  );
}
