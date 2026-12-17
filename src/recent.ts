import type { Lead, OrderLine, RecentStyle } from "./types";

export function touchRecent(
  list: RecentStyle[],
  showId: string,
  raw: string,
  now = Date.now(),
): RecentStyle[] {
  const styleNumber = raw.trim();
  if (!styleNumber) return list;
  const key = styleNumber.toLowerCase();
  const existing = list.find((item) => item.showId === showId && item.styleNumber.toLowerCase() === key);
  const next = list.filter((item) => !(item.showId === showId && item.styleNumber.toLowerCase() === key));
  next.push({
    showId,
    styleNumber,
    lastUsed: now,
    uses: (existing?.uses ?? 0) + 1,
  });
  return next.sort((a, b) => b.lastUsed - a.lastUsed).slice(0, 40);
}

export function stylesForShow(leads: Lead[], recent: RecentStyle[], showId: string): string[] {
  const seen = new Set<string>();
  const styles: string[] = [];
  const add = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    styles.push(trimmed);
  };
  recent
    .filter((item) => item.showId === showId)
    .sort((a, b) => b.lastUsed - a.lastUsed)
    .forEach((item) => add(item.styleNumber));
  for (const lead of leads) {
    if (lead.showId !== showId) continue;
    for (const line of lead.lines) add(line.styleNumber);
  }
  return styles;
}

export function findLatestLine(
  leads: Lead[],
  showId: string,
  styleNumber: string,
  exceptLineId?: string,
): OrderLine | null {
  const key = styleNumber.trim().toLowerCase();
  if (!key) return null;
  let best: OrderLine | null = null;
  let bestTime = -1;
  for (const lead of leads) {
    if (lead.showId !== showId) continue;
    for (const line of lead.lines) {
      if (line.id === exceptLineId) continue;
      if (line.styleNumber.trim().toLowerCase() !== key) continue;
      if (lead.updatedAt >= bestTime) {
        best = line;
        bestTime = lead.updatedAt;
      }
    }
  }
  return best;
}
