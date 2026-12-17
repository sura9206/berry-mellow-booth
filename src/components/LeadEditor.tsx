import { useEffect, useState } from "react";
import { buyerTotals } from "../calc";
import { copyText } from "../clipboard";
import { CHANNEL_OPTIONS, FOLLOW_OPTIONS, INTENT_OPTIONS, STATUS_OPTIONS, TIER_OPTIONS } from "../labels";
import { formatMoney } from "../money";
import { leadSummary } from "../summary";
import type { Channel, FollowUp, Intent, Lead, LeadPatch, LeadStatus, RecentStyle, StoredPhoto, Tier } from "../types";
import type { SaveState } from "../useBooth";
import { BackIcon } from "./Icons";
import { PhotoField } from "./PhotoField";
import { StyleLines } from "./StyleLines";

export function LeadEditor({
  lead,
  leads,
  showName,
  recentStyles,
  saveState,
  photoVersion,
  autoFocus,
  getPhoto,
  onBack,
  onPatch,
  onDelete,
  onRememberStyle,
  onAttachPhoto,
  onRemovePhoto,
  onToast,
}: {
  lead: Lead;
  leads: Lead[];
  showName: string;
  recentStyles: RecentStyle[];
  saveState: SaveState;
  photoVersion: number;
  autoFocus: boolean;
  getPhoto: (id: string) => Promise<StoredPhoto | null>;
  onBack: () => void;
  onPatch: (patch: LeadPatch) => void;
  onDelete: () => void;
  onRememberStyle: (styleNumber: string) => void;
  onAttachPhoto: (file: Blob) => Promise<void>;
  onRemovePhoto: () => void;
  onToast: (message: string) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const totals = buyerTotals(lead.lines);

  useEffect(() => {
    setConfirmDelete(false);
  }, [lead.id]);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  async function copySummary() {
    const ok = await copyText(leadSummary(showName, lead));
    onToast(ok ? "Summary copied" : "Couldn't copy. Try Export instead.");
  }

  return (
    <section className="detail-pane" aria-label="Lead">
      <form
        className="editor"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="editor-body">
          <button type="button" className="back-btn" onClick={onBack}>
            <BackIcon />
            All buyers
          </button>
          <div className="field">
            <label htmlFor={`${lead.id}-boutique`}>Boutique / Store Name</label>
            <input
              id={`${lead.id}-boutique`}
              className="boutique-input"
              value={lead.boutique}
              autoFocus={autoFocus}
              autoCapitalize="words"
              autoComplete="organization"
              placeholder="Store name"
              onChange={(event) => onPatch({ boutique: event.target.value })}
            />
          </div>
          <Segment
            label="Priority Tier"
            value={lead.tier}
            options={TIER_OPTIONS}
            tone="tier"
            onChange={(tier) => onPatch({ tier: tier as Tier })}
          />
          <h2 className="section-label">Styles</h2>
          <StyleLines
            lead={lead}
            leads={leads}
            recentStyles={recentStyles}
            onChange={(lines) => onPatch({ lines })}
            onRemember={(styleNumber) => onRememberStyle(styleNumber)}
          />
          <h2 className="section-label">Buyer</h2>
          <div className="pair">
            <TextField id={`${lead.id}-buyer`} label="Buyer Name" value={lead.buyerName} autoComplete="name" autoCapitalize="words" onChange={(buyerName) => onPatch({ buyerName })} />
            <TextField id={`${lead.id}-phone`} label="Phone / WhatsApp" value={lead.phone} autoComplete="tel" inputMode="tel" onChange={(phone) => onPatch({ phone })} />
          </div>
          <div className="pair">
            <TextField id={`${lead.id}-email`} label="Email" value={lead.email} autoComplete="email" inputMode="email" autoCapitalize="none" onChange={(email) => onPatch({ email })} />
            <TextField id={`${lead.id}-city`} label="City / State" value={lead.cityState} autoComplete="address-level2" autoCapitalize="words" onChange={(cityState) => onPatch({ cityState })} />
          </div>
          <Segment label="Order Intent" value={lead.intent} options={INTENT_OPTIONS} onChange={(intent) => onPatch({ intent: intent as Intent })} />
          <Segment label="Channel / Platform" value={lead.channel} options={CHANNEL_OPTIONS} onChange={(channel) => onPatch({ channel: channel as Channel })} />
          <Segment label="Follow-up Timing" value={lead.followUp} options={FOLLOW_OPTIONS} onChange={(followUp) => onPatch({ followUp: followUp as FollowUp })} />
          <Segment label="Status" value={lead.status} options={STATUS_OPTIONS} onChange={(status) => onPatch({ status: status as LeadStatus })} />
          <div className="field">
            <label htmlFor={`${lead.id}-notes`}>Notes</label>
            <textarea id={`${lead.id}-notes`} value={lead.notes} rows={4} onChange={(event) => onPatch({ notes: event.target.value })} />
          </div>
          <PhotoField
            photoId={lead.photoId}
            photoVersion={photoVersion}
            getPhoto={getPhoto}
            onFile={onAttachPhoto}
            onRemove={onRemovePhoto}
          />
          <button
            type="button"
            className="text-btn danger delete-lead"
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              onDelete();
            }}
          >
            {confirmDelete ? "Tap again to delete" : "Delete lead"}
          </button>
        </div>
        <div className="editor-bar">
          <p className="bar-total">
            <strong>{totals.packs} packs</strong>
            <span>{totals.pcs} pcs</span>
            <strong>{formatMoney(totals.dollars)}</strong>
          </p>
          <button type="button" className="btn btn-primary" onClick={() => void copySummary()}>
            Copy summary
          </button>
          <p className="save-line" aria-live="polite">
            {saveState === "saving" ? "Saving…" : saveState === "error" ? "Save problem — export a backup before closing." : "Saved on this device"}
          </p>
        </div>
      </form>
    </section>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  autoCapitalize,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  autoCapitalize?: "words" | "none";
  inputMode?: "tel" | "email";
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCapitalize === "none" ? "off" : undefined}
        inputMode={inputMode}
        spellCheck={autoCapitalize === "none" ? false : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function Segment({
  label,
  value,
  options,
  tone,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ id: string; label: string }>;
  tone?: "tier";
  onChange: (id: string) => void;
}) {
  const labelId = `${label.replace(/\s+/g, "-").toLowerCase()}-label`;
  return (
    <div className="field">
      <span className="field-label" id={labelId}>
        {label}
      </span>
      <div className={tone === "tier" ? "segment tier" : "segment"} role="group" aria-labelledby={labelId}>
        {options.map((option) => {
          const [kicker, rest] = option.label.split(" - ");
          return (
            <button
              key={option.id}
              type="button"
              data-tier={option.id}
              aria-pressed={value === option.id}
              aria-label={option.label}
              onClick={() => onChange(option.id)}
            >
              {rest ? (
                <>
                  <span className="seg-kicker">{kicker}</span>
                  <span className="seg-label">{rest}</span>
                </>
              ) : (
                option.label
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function EmptyDetail() {
  return (
    <section className="detail-pane" aria-label="Lead">
      <div className="empty-detail">
        <img className="mark mark-lg" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width={72} height={72} />
        <h2>Ready when the buyer is</h2>
        <p>Choose someone from the list, or add a lead. Packs and show prices total on this device.</p>
      </div>
    </section>
  );
}
