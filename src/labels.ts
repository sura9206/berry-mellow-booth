import type { Channel, Delivery, FollowUp, Intent, LeadStatus, PackId, Tier } from "./types";

export const TIER_LABEL: Record<Tier, string> = {
  A: "A - Hot / Order",
  B: "B - Follow-up",
  C: "C - Browse",
};

export const INTENT_LABEL: Record<Intent, string> = {
  "at-once": "At-Once",
  "preorder-ss27": "Pre-Order SS27",
  both: "Both",
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  direct: "Direct",
  faire: "Faire Direct",
  fashiongo: "FashionGo",
};

export const FOLLOW_LABEL: Record<FollowUp, string> = {
  "same-day": "Same Day",
  "2-3-days": "2-3 Days",
  "next-week": "Next Week",
};

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New",
  "followed-up": "Followed Up",
  ordered: "Ordered",
};

export const DELIVERY_LABEL: Record<Delivery, string> = {
  "at-once": "At-Once",
  "pre-order": "Pre-Order",
};

export const PACKS: Record<PackId, { label: string; pcs: number }> = {
  "6pc-321": { label: "6pc (3S/2M/1L)", pcs: 6 },
  "222": { label: "2-2-2 (6pc)", pcs: 6 },
  "111": { label: "1-1-1 Test (3pc)", pcs: 3 },
  custom: { label: "Custom", pcs: 0 },
};

export const TIER_OPTIONS = (Object.keys(TIER_LABEL) as Tier[]).map((id) => ({
  id,
  label: TIER_LABEL[id],
}));

export const INTENT_OPTIONS = (Object.keys(INTENT_LABEL) as Intent[]).map((id) => ({
  id,
  label: INTENT_LABEL[id],
}));

export const CHANNEL_OPTIONS = (Object.keys(CHANNEL_LABEL) as Channel[]).map((id) => ({
  id,
  label: CHANNEL_LABEL[id],
}));

export const FOLLOW_OPTIONS = (Object.keys(FOLLOW_LABEL) as FollowUp[]).map((id) => ({
  id,
  label: FOLLOW_LABEL[id],
}));

export const STATUS_OPTIONS = (Object.keys(STATUS_LABEL) as LeadStatus[]).map((id) => ({
  id,
  label: STATUS_LABEL[id],
}));

export const PACK_OPTIONS = (Object.keys(PACKS) as PackId[]).map((id) => ({
  id,
  label: PACKS[id].label,
}));

export const DELIVERY_OPTIONS = (Object.keys(DELIVERY_LABEL) as Delivery[]).map((id) => ({
  id,
  label: DELIVERY_LABEL[id],
}));

export const FILTERS: Array<{ id: import("./types").FilterId; label: string }> = [
  { id: "all", label: "All" },
  { id: "A", label: "Tier A" },
  { id: "B", label: "Tier B" },
  { id: "C", label: "Tier C" },
  { id: "at-once", label: "At-Once" },
  { id: "pre-order", label: "Pre-Order" },
  { id: "new", label: "New" },
  { id: "followed-up", label: "Followed Up" },
  { id: "ordered", label: "Ordered" },
];

export function nextStatus(status: LeadStatus): LeadStatus {
  const order: LeadStatus[] = ["new", "followed-up", "ordered"];
  return order[(order.indexOf(status) + 1) % order.length];
}
