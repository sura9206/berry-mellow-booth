import { isCountedLine, lineDollars, linePcs, packLabel, buyerTotals } from "./calc";
import {
  CHANNEL_LABEL,
  DELIVERY_LABEL,
  FOLLOW_LABEL,
  INTENT_LABEL,
  STATUS_LABEL,
  TIER_LABEL,
} from "./labels";
import { formatMoney } from "./money";
import type { Lead, OrderLine } from "./types";

export function stylesSummary(lines: OrderLine[]): string {
  return lines
    .filter(isCountedLine)
    .map((line) => {
      const color = line.color.trim();
      const name = color ? `${line.styleNumber.trim()} ${color}` : line.styleNumber.trim();
      return `${name} ${packLabel(line)} x${line.packs} (${linePcs(line)} pcs)`;
    })
    .join("; ");
}

export function cardStyleText(lines: OrderLine[]): string {
  const names = lines.filter(isCountedLine).map((line) => line.styleNumber.trim());
  if (names.length === 0) return "No styles yet";
  const shown = names.slice(0, 3).join(", ");
  return names.length > 3 ? `${shown} +${names.length - 3}` : shown;
}

function lineDetail(line: OrderLine): string {
  const parts = [line.styleNumber.trim()];
  if (line.color.trim()) parts.push(line.color.trim());
  parts.push(
    packLabel(line),
    `${line.packs} packs`,
    `${linePcs(line)} pcs`,
    formatMoney(line.unitPrice),
    formatMoney(lineDollars(line)),
    DELIVERY_LABEL[line.delivery],
  );
  return parts.join(" · ");
}

export function leadSummary(showName: string, lead: Lead): string {
  const totals = buyerTotals(lead.lines);
  const rows = ["Berry Mellow", showName, "", `Boutique: ${lead.boutique.trim() || "(unnamed)"}`];
  const optional: Array<[string, string]> = [
    ["Buyer", lead.buyerName],
    ["Email", lead.email],
    ["Phone", lead.phone],
    ["City/State", lead.cityState],
  ];
  for (const [label, value] of optional) {
    if (value.trim()) rows.push(`${label}: ${value.trim()}`);
  }
  rows.push(
    `Tier: ${TIER_LABEL[lead.tier]}`,
    `Intent: ${INTENT_LABEL[lead.intent]}`,
    `Channel: ${CHANNEL_LABEL[lead.channel]}`,
    `Follow-up: ${FOLLOW_LABEL[lead.followUp]}`,
    `Status: ${STATUS_LABEL[lead.status]}`,
    "",
    "Styles",
  );
  const counted = lead.lines.filter(isCountedLine);
  if (counted.length === 0) rows.push("- None yet");
  else counted.forEach((line) => rows.push(`- ${lineDetail(line)}`));
  rows.push("", `Total: ${totals.packs} packs · ${totals.pcs} pcs · ${formatMoney(totals.dollars)}`);
  if (lead.notes.trim()) rows.push("", "Notes:", lead.notes.trim());
  return rows.join("\n");
}
