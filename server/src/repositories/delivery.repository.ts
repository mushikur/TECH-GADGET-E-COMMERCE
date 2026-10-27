import { DeliveryLocation, DeliveryRule, DeliveryZone } from "../models/fulfillment.js";

const safeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function findPublicLocations(q: string, limit: number) {
  const tokens = q.toLowerCase().split(/[^a-z0-9\u0980-\u09ff]+/u).filter(Boolean);
  const filter: Record<string, unknown> = { active: true };
  if (tokens.length) filter.searchTerms = { $all: tokens.map((token) => new RegExp(`^${safeRegex(token)}`, "i")) };
  return DeliveryLocation.find(filter).populate({ path: "zone", match: { active: true }, select: "name code" }).sort({ district: 1, area: 1, label: 1 }).limit(limit).lean();
}

export function findAdminDeliveryData() {
  return Promise.all([
    DeliveryZone.find().sort({ name: 1 }).lean(),
    DeliveryLocation.find().populate("zone", "name code").sort({ district: 1, area: 1 }).lean(),
    DeliveryRule.find().select("+matchKey").populate("zone", "name code").sort({ scope: 1, name: 1 }).lean(),
  ]);
}
