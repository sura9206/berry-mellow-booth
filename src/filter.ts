import type { FilterId, Lead } from "./types";

export function matchesLead(lead: Lead, filter: FilterId, query: string): boolean {
  if (!matchesFilter(lead, filter)) return false;
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    lead.boutique,
    lead.buyerName,
    lead.email,
    lead.phone,
    lead.cityState,
    lead.notes,
    ...lead.lines.flatMap((line) => [line.styleNumber, line.color]),
  ]
    .join("\n")
    .toLowerCase();
  return haystack.includes(needle);
}

function matchesFilter(lead: Lead, filter: FilterId): boolean {
  if (filter === "all") return true;
  if (filter === "A" || filter === "B" || filter === "C") return lead.tier === filter;
  if (filter === "new" || filter === "followed-up" || filter === "ordered") return lead.status === filter;
  const intentHit =
    lead.intent === "both" ||
    (filter === "at-once" && lead.intent === "at-once") ||
    (filter === "pre-order" && lead.intent === "preorder-ss27");
  const lineHit = lead.lines.some((line) => line.delivery === filter);
  return intentHit || lineHit;
}
