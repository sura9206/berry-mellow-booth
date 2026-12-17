import { buyerTotals } from "../calc";
import { FILTERS, STATUS_LABEL } from "../labels";
import { formatMoney } from "../money";
import { cardStyleText } from "../summary";
import type { FilterId, Lead, LeadStatus } from "../types";
import { usePhotoUrl } from "../usePhotoUrl";
import type { StoredPhoto } from "../types";
import { SearchIcon } from "./Icons";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function BuyerList({
  leads,
  visibleLeads,
  metrics,
  filter,
  query,
  selectedId,
  photoVersion,
  getPhoto,
  onQuery,
  onFilter,
  onOpen,
  onCycle,
  onCreate,
}: {
  leads: Lead[];
  visibleLeads: Lead[];
  metrics: { leads: number; aTier: number; packs: number; dollars: number };
  filter: FilterId;
  query: string;
  selectedId: string | null;
  photoVersion: number;
  getPhoto: (id: string) => Promise<StoredPhoto | null>;
  onQuery: (value: string) => void;
  onFilter: (filter: FilterId) => void;
  onOpen: (id: string) => void;
  onCycle: (lead: Lead) => void;
  onCreate: () => void;
}) {
  const money = formatMoney(metrics.dollars);
  return (
    <section className="list-pane" aria-label="Buyers">
      <div className="metrics" aria-label="Show totals">
        <Metric value={String(metrics.leads)} label="Leads" />
        <Metric value={String(metrics.aTier)} label="A-Tier" />
        <Metric value={String(metrics.packs)} label="Packs" />
        <Metric value={money} label="Est. $" long={money.length > 7} />
      </div>
      <div className="search-wrap">
        <SearchIcon />
        <input
          className="search"
          value={query}
          placeholder="Boutique, buyer, style, notes"
          aria-label="Search buyers"
          onChange={(event) => onQuery(event.target.value)}
        />
        {query ? (
          <button type="button" className="search-clear" onClick={() => onQuery("")} aria-label="Clear search">
            Clear
          </button>
        ) : null}
      </div>
      <div className="filters" role="group" aria-label="Filter leads">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="chip"
            aria-pressed={filter === item.id}
            onClick={() => onFilter(filter === item.id && item.id !== "all" ? "all" : item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {filter !== "all" || query ? <p className="result-count">{visibleLeads.length} shown</p> : null}
      {leads.length === 0 ? (
        <div className="empty-list">
          <h2>No buyers yet</h2>
          <p>Add a boutique while you're on the floor. It stays on this device, online or not.</p>
        </div>
      ) : visibleLeads.length === 0 ? (
        <div className="empty-list">
          <h2>Nothing matches</h2>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onQuery("");
              onFilter("all");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="lead-list">
          {visibleLeads.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              selected={lead.id === selectedId}
              photoVersion={photoVersion}
              getPhoto={getPhoto}
              onOpen={onOpen}
              onCycle={onCycle}
            />
          ))}
        </div>
      )}
      <div className="list-toolbar">
        <button type="button" className="btn btn-primary new-lead" onClick={onCreate}>
          New lead
        </button>
      </div>
    </section>
  );
}

function Metric({ value, label, long = false }: { value: string; label: string; long?: boolean }) {
  return (
    <div className="metric" data-long={long ? "true" : "false"}>
      <div className="metric-value">{value}</div>
      <div className="metric-label">{label}</div>
    </div>
  );
}

function LeadCard({
  lead,
  selected,
  photoVersion,
  getPhoto,
  onOpen,
  onCycle,
}: {
  lead: Lead;
  selected: boolean;
  photoVersion: number;
  getPhoto: (id: string) => Promise<StoredPhoto | null>;
  onOpen: (id: string) => void;
  onCycle: (lead: Lead) => void;
}) {
  const url = usePhotoUrl(lead.photoId, photoVersion, getPhoto);
  const totals = buyerTotals(lead.lines);
  const meta = [lead.buyerName.trim(), lead.cityState.trim()].filter(Boolean).join(" · ");
  const detail = [cardStyleText(lead.lines)];
  if (totals.packs > 0) detail.push(`${totals.packs} packs`, formatMoney(totals.dollars));
  return (
    <article className={cx("lead-card", selected && "is-selected")}>
      <button type="button" className="lead-open" onClick={() => onOpen(lead.id)}>
        <span className={cx("tier-badge", `tier-${lead.tier}`)}>{lead.tier}</span>
        {url ? <img className="lead-photo" src={url} alt="" /> : null}
        <span className="lead-copy">
          <span className="lead-name">{lead.boutique.trim() || "Untitled boutique"}</span>
          {meta ? <span className="lead-meta">{meta}</span> : null}
          <span className="lead-styles">{detail.join(" · ")}</span>
        </span>
      </button>
      <button
        type="button"
        className={cx("status-chip", `status-${lead.status}`)}
        aria-label={`Status: ${STATUS_LABEL[lead.status]}. Activate to change.`}
        onClick={() => onCycle(lead)}
      >
        {STATUS_LABEL[lead.status as LeadStatus]}
      </button>
    </article>
  );
}
