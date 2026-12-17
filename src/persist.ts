import type {
  Channel,
  Delivery,
  FollowUp,
  Intent,
  Lead,
  LeadStatus,
  OrderLine,
  PackId,
  Persisted,
  RecentStyle,
  Show,
  Tier,
} from "./types";
import { uid } from "./types";

export const MIRROR_KEY = "berry-mellow-mirror-v1";
export const DEFAULT_SHOW_ID = "la-market-jan-2027";

export const SEEDED_SHOWS: readonly Show[] = [
  { id: "la-market-jan-2027", name: "LA Market Jan 2027 (1/11–13)", custom: false, createdAt: 1 },
  { id: "dallas-jan-2027", name: "Dallas Jan 2027 (1/19–22)", custom: false, createdAt: 2 },
  { id: "magic-lv-feb-2027", name: "MAGIC LV Feb 2027 (2/16–18)", custom: false, createdAt: 3 },
];

const TIERS: readonly Tier[] = ["A", "B", "C"];
const INTENTS: readonly Intent[] = ["at-once", "preorder-ss27", "both"];
const CHANNELS: readonly Channel[] = ["direct", "faire", "fashiongo"];
const FOLLOWS: readonly FollowUp[] = ["same-day", "2-3-days", "next-week"];
const STATUSES: readonly LeadStatus[] = ["new", "followed-up", "ordered"];
const DELIVERIES: readonly Delivery[] = ["at-once", "pre-order"];
const PACKS: readonly PackId[] = ["6pc-321", "222", "111", "custom"];

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function intIn(value: unknown, min: number, max: number, fallback: number): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, Math.round(numeric)));
}

function moneyAmount(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.min(100000, Math.round(numeric * 100) / 100);
}

export function compareShows(a: Show, b: Show): number {
  if (a.custom !== b.custom) return a.custom ? 1 : -1;
  return a.createdAt - b.createdAt;
}

export function emptyPersisted(now = Date.now()): Persisted {
  return {
    version: 1,
    savedAt: now,
    activeShowId: DEFAULT_SHOW_ID,
    shows: SEEDED_SHOWS.map((show) => ({ ...show })),
    leads: [],
    recentStyles: [],
  };
}

function normalizeShow(value: unknown): Show | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Show>;
  if (typeof raw.id !== "string" || !raw.id) return null;
  const seed = SEEDED_SHOWS.find((show) => show.id === raw.id);
  if (seed) return { ...seed };
  if (typeof raw.name !== "string" || !raw.name.trim()) return null;
  return {
    id: raw.id,
    name: raw.name.trim().slice(0, 80),
    custom: true,
    createdAt: numberOr(raw.createdAt, Date.now()),
  };
}

function normalizeLine(value: unknown): OrderLine | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<OrderLine>;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
    styleNumber: text(raw.styleNumber, 80),
    color: text(raw.color, 80),
    packId: oneOf(raw.packId, PACKS, "6pc-321"),
    customPcs: intIn(raw.customPcs, 1, 99, 6),
    packs: intIn(raw.packs, 1, 500, 1),
    unitPrice: moneyAmount(raw.unitPrice),
    delivery: oneOf(raw.delivery, DELIVERIES, "pre-order"),
  };
}

function normalizeLead(value: unknown): Lead | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Lead>;
  const boutique = text(raw.boutique, 160);
  const buyerName = text(raw.buyerName, 120);
  const notes = text(raw.notes, 4000);
  const lines = Array.isArray(raw.lines) ? raw.lines.map(normalizeLine).filter((line): line is OrderLine => !!line) : [];
  const hasContent = Boolean(boutique || buyerName || notes || lines.some((line) => line.styleNumber.trim()));
  if (!hasContent && typeof raw.id !== "string") return null;
  const createdAt = numberOr(raw.createdAt, Date.now());
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
    showId: typeof raw.showId === "string" && raw.showId ? raw.showId : DEFAULT_SHOW_ID,
    boutique,
    buyerName,
    email: text(raw.email, 160),
    phone: text(raw.phone, 80),
    cityState: text(raw.cityState, 120),
    tier: oneOf(raw.tier, TIERS, "B"),
    intent: oneOf(raw.intent, INTENTS, "preorder-ss27"),
    channel: oneOf(raw.channel, CHANNELS, "direct"),
    followUp: oneOf(raw.followUp, FOLLOWS, "same-day"),
    status: oneOf(raw.status, STATUSES, "new"),
    notes,
    lines,
    photoId: typeof raw.photoId === "string" && raw.photoId ? raw.photoId : null,
    createdAt,
    updatedAt: numberOr(raw.updatedAt, createdAt),
  };
}

function normalizeRecent(value: unknown): RecentStyle | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<RecentStyle>;
  if (typeof raw.showId !== "string" || !raw.showId) return null;
  if (typeof raw.styleNumber !== "string" || !raw.styleNumber.trim()) return null;
  return {
    showId: raw.showId,
    styleNumber: raw.styleNumber.trim().slice(0, 80),
    lastUsed: numberOr(raw.lastUsed, 0),
    uses: intIn(raw.uses, 1, 100000, 1),
  };
}

export function sanitizePersisted(value: unknown): Persisted | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Persisted>;
  if (raw.version !== 1) return null;
  if (!Array.isArray(raw.shows) && !Array.isArray(raw.leads)) return null;
  const shows = (Array.isArray(raw.shows) ? raw.shows : []).map(normalizeShow).filter((show): show is Show => !!show);
  const leads = (Array.isArray(raw.leads) ? raw.leads : []).map(normalizeLead).filter((lead): lead is Lead => !!lead);
  const recentStyles = (Array.isArray(raw.recentStyles) ? raw.recentStyles : [])
    .map(normalizeRecent)
    .filter((item): item is RecentStyle => !!item);
  if (shows.length === 0 && leads.length === 0 && recentStyles.length === 0 && typeof raw.savedAt !== "number") {
    return null;
  }
  return {
    version: 1,
    savedAt: numberOr(raw.savedAt, 0),
    activeShowId: typeof raw.activeShowId === "string" ? raw.activeShowId : "",
    shows,
    leads,
    recentStyles,
  };
}

function hasBoothData(data: Persisted): boolean {
  return data.shows.length > 0 || data.leads.length > 0 || data.recentStyles.length > 0;
}

export function choosePersisted(stored: Persisted | null, mirror: Persisted | null): Persisted {
  const list = [stored, mirror].filter((item): item is Persisted => !!item && hasBoothData(item));
  const best = [...list].sort((a, b) => b.savedAt - a.savedAt)[0] ?? emptyPersisted();
  const shows: Show[] = [];
  const seen = new Set<string>();
  for (const show of best.shows) {
    if (seen.has(show.id)) continue;
    seen.add(show.id);
    shows.push(show);
  }
  for (const seed of SEEDED_SHOWS) {
    const index = shows.findIndex((show) => show.id === seed.id);
    if (index === -1) shows.push({ ...seed });
    else shows[index] = { ...seed };
  }
  shows.sort(compareShows);
  const activeShowId = shows.some((show) => show.id === best.activeShowId) ? best.activeShowId : DEFAULT_SHOW_ID;
  return {
    version: 1,
    savedAt: best.savedAt,
    activeShowId,
    shows,
    leads: best.leads,
    recentStyles: best.recentStyles,
  };
}

export function readMirror(storage: Storage): Persisted | null {
  try {
    const raw = storage.getItem(MIRROR_KEY);
    if (!raw) return null;
    return sanitizePersisted(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function writeMirror(data: Persisted, storage: Storage): void {
  try {
    storage.setItem(MIRROR_KEY, JSON.stringify(data));
  } catch {
    // The mirror is a safety copy. The primary store still gets the write.
  }
}
