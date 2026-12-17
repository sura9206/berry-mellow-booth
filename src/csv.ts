import { buyerTotals, isCountedLine, lineDollars, linePcs, packLabel } from "./calc";
import {
  CHANNEL_LABEL,
  DELIVERY_LABEL,
  FOLLOW_LABEL,
  INTENT_LABEL,
  STATUS_LABEL,
  TIER_LABEL,
} from "./labels";
import { moneyNumber } from "./money";
import { stylesSummary } from "./summary";
import type { Lead } from "./types";

const LEAD_HEADERS = [
  "Show",
  "Timestamp",
  "Boutique",
  "Buyer",
  "Email",
  "Phone",
  "City/State",
  "Tier",
  "Intent",
  "Channel",
  "Follow-up",
  "Status",
  "Interested Styles",
  "Total Packs",
  "Total Pcs",
  "Est $",
  "Notes",
];

const LINE_HEADERS = [
  "Show",
  "Boutique",
  "Buyer",
  "Email",
  "Style #",
  "Color",
  "Pack Config",
  "Packs",
  "Pcs",
  "Unit Price",
  "Line Total",
  "Delivery",
  "Notes",
];

export function csvEscape(value: string | number): string {
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const lines = [headers, ...rows].map((row) => row.map(csvEscape).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function formatTimestamp(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fileSlug(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug.slice(0, 60) || "show";
}

export function leadsFilename(showName: string): string {
  return `berry-mellow-leads-${fileSlug(showName)}.csv`;
}

export function orderLinesFilename(showName: string): string {
  return `berry-mellow-order-lines-${fileSlug(showName)}.csv`;
}

export function leadsCsv(showName: string, leads: Lead[]): string {
  const rows = [...leads]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((lead) => {
      const totals = buyerTotals(lead.lines);
      return [
        showName,
        formatTimestamp(lead.createdAt),
        lead.boutique.trim(),
        lead.buyerName.trim(),
        lead.email.trim(),
        lead.phone.trim(),
        lead.cityState.trim(),
        TIER_LABEL[lead.tier],
        INTENT_LABEL[lead.intent],
        CHANNEL_LABEL[lead.channel],
        FOLLOW_LABEL[lead.followUp],
        STATUS_LABEL[lead.status],
        stylesSummary(lead.lines),
        totals.packs,
        totals.pcs,
        moneyNumber(totals.dollars),
        lead.notes.trim(),
      ];
    });
  return toCsv(LEAD_HEADERS, rows);
}

export function orderLinesCsv(showName: string, leads: Lead[]): string {
  const rows: Array<Array<string | number>> = [];
  const ordered = [...leads].sort((a, b) => a.createdAt - b.createdAt);
  for (const lead of ordered) {
    for (const line of lead.lines) {
      if (!isCountedLine(line)) continue;
      rows.push([
        showName,
        lead.boutique.trim(),
        lead.buyerName.trim(),
        lead.email.trim(),
        line.styleNumber.trim(),
        line.color.trim(),
        packLabel(line),
        line.packs,
        linePcs(line),
        moneyNumber(line.unitPrice),
        moneyNumber(lineDollars(line)),
        DELIVERY_LABEL[line.delivery],
        lead.notes.trim(),
      ]);
    }
  }
  return toCsv(LINE_HEADERS, rows);
}
