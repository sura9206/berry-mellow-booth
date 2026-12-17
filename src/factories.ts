import { defaultDelivery } from "./calc";
import type { Delivery, Lead, OrderLine } from "./types";
import { uid } from "./types";

export function blankLine(delivery: Delivery = "pre-order"): OrderLine {
  return {
    id: uid(),
    styleNumber: "",
    color: "",
    packId: "6pc-321",
    customPcs: 6,
    packs: 1,
    unitPrice: 0,
    delivery,
  };
}

export function blankLead(showId: string, now = Date.now()): Lead {
  return {
    id: uid(),
    showId,
    boutique: "",
    buyerName: "",
    email: "",
    phone: "",
    cityState: "",
    tier: "B",
    intent: "preorder-ss27",
    channel: "direct",
    followUp: "same-day",
    status: "new",
    notes: "",
    lines: [blankLine(defaultDelivery("preorder-ss27"))],
    photoId: null,
    createdAt: now,
    updatedAt: now,
  };
}
