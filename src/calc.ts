import { PACKS } from "./labels";
import { roundMoney } from "./money";
import type { BuyerTotals, OrderLine } from "./types";

export function pcsPerPack(line: Pick<OrderLine, "packId" | "customPcs">): number {
  if (line.packId === "custom") {
    const pcs = Math.round(line.customPcs);
    return Number.isFinite(pcs) && pcs > 0 ? pcs : 0;
  }
  return PACKS[line.packId].pcs;
}

export function packLabel(line: Pick<OrderLine, "packId" | "customPcs">): string {
  if (line.packId === "custom") return `Custom (${pcsPerPack(line)}pc)`;
  return PACKS[line.packId].label;
}

export function isCountedLine(line: OrderLine): boolean {
  return line.styleNumber.trim().length > 0;
}

export function linePcs(line: OrderLine): number {
  if (!isCountedLine(line)) return 0;
  return Math.max(0, line.packs) * pcsPerPack(line);
}

export function lineDollars(line: OrderLine): number {
  return roundMoney(linePcs(line) * (Number.isFinite(line.unitPrice) ? line.unitPrice : 0));
}

export function buyerTotals(lines: OrderLine[]): BuyerTotals {
  return lines.reduce<BuyerTotals>(
    (totals, line) => {
      if (!isCountedLine(line)) return totals;
      totals.packs += Math.max(0, line.packs);
      totals.pcs += linePcs(line);
      totals.dollars = roundMoney(totals.dollars + lineDollars(line));
      return totals;
    },
    { packs: 0, pcs: 0, dollars: 0 },
  );
}

export function showMetrics(leads: Array<{ tier: string; lines: OrderLine[] }>): {
  leads: number;
  aTier: number;
  packs: number;
  dollars: number;
} {
  return leads.reduce(
    (metrics, lead) => {
      const totals = buyerTotals(lead.lines);
      metrics.leads += 1;
      if (lead.tier === "A") metrics.aTier += 1;
      metrics.packs += totals.packs;
      metrics.dollars = roundMoney(metrics.dollars + totals.dollars);
      return metrics;
    },
    { leads: 0, aTier: 0, packs: 0, dollars: 0 },
  );
}

export function fittedSize(
  width: number,
  height: number,
  maxEdge = 1280,
): { width: number; height: number } {
  const longest = Math.max(width, height, 1);
  const scale = Math.min(1, maxEdge / longest);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function defaultDelivery(intent: "at-once" | "preorder-ss27" | "both"): "at-once" | "pre-order" {
  return intent === "at-once" ? "at-once" : "pre-order";
}
