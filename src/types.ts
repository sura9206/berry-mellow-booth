export type Tier = "A" | "B" | "C";
export type Intent = "at-once" | "preorder-ss27" | "both";
export type Channel = "direct" | "faire" | "fashiongo";
export type FollowUp = "same-day" | "2-3-days" | "next-week";
export type LeadStatus = "new" | "followed-up" | "ordered";
export type Delivery = "at-once" | "pre-order";
export type PackId = "6pc-321" | "222" | "111" | "custom";

export type FilterId = "all" | Tier | "at-once" | "pre-order" | LeadStatus;

export interface OrderLine {
  id: string;
  styleNumber: string;
  color: string;
  packId: PackId;
  customPcs: number;
  packs: number;
  unitPrice: number;
  delivery: Delivery;
}

export interface Lead {
  id: string;
  showId: string;
  boutique: string;
  buyerName: string;
  email: string;
  phone: string;
  cityState: string;
  tier: Tier;
  intent: Intent;
  channel: Channel;
  followUp: FollowUp;
  status: LeadStatus;
  notes: string;
  lines: OrderLine[];
  photoId: string | null;
  createdAt: number;
  updatedAt: number;
}

export type LeadPatch = Partial<Omit<Lead, "id" | "showId" | "createdAt" | "updatedAt">>;

export interface Show {
  id: string;
  name: string;
  custom: boolean;
  createdAt: number;
}

export interface RecentStyle {
  showId: string;
  styleNumber: string;
  lastUsed: number;
  uses: number;
}

export interface Persisted {
  version: 1;
  savedAt: number;
  activeShowId: string;
  shows: Show[];
  leads: Lead[];
  recentStyles: RecentStyle[];
}

export interface StoredPhoto {
  id: string;
  mime: "image/jpeg";
  blob: Blob;
  width: number;
  height: number;
  createdAt: number;
}

export interface BuyerTotals {
  packs: number;
  pcs: number;
  dollars: number;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
