import { DeliveryLocation, DeliveryRule, DeliveryZone } from "../models/fulfillment.js";
import { findAdminDeliveryData, findPublicLocations } from "../repositories/delivery.repository.js";
import { AppError } from "../utils/app-error.js";
import type { DeliveryLocationInput, DeliveryRuleInput, DeliveryZoneInput, LocationSearchInput } from "../validators/delivery.validator.js";

type ObjectRecord = Record<string, unknown> & { _id: unknown };
const serialize = (item: ObjectRecord) => ({ ...item, id: String(item._id), _id: undefined });
const conflict = (error: unknown) => typeof error === "object" && error !== null && "code" in error && error.code === 11000
  ? new AppError(409, "DELIVERY_CONFLICT", "A delivery record already uses that code or matching scope.") : error;

async function requireZone(id?: string) {
  if (id && !await DeliveryZone.exists({ _id: id })) throw new AppError(422, "INVALID_DELIVERY_ZONE", "The selected delivery zone does not exist.");
}

export async function searchLocations(input: LocationSearchInput) {
  const items = await findPublicLocations(input.q, input.limit);
  return items.map((item) => serialize(item as unknown as ObjectRecord));
}

export async function getAdminDeliverySettings() {
  const [zones, locations, rules] = await findAdminDeliveryData();
  return {
    zones: zones.map((item) => serialize(item as unknown as ObjectRecord)),
    locations: locations.map((item) => serialize(item as unknown as ObjectRecord)),
    rules: rules.map((item) => serialize(item as unknown as ObjectRecord)),
  };
}

export async function createZone(input: DeliveryZoneInput) {
  try { const item = new DeliveryZone(input as Record<string, unknown>); await item.save(); return serialize(item.toObject() as ObjectRecord); } catch (error) { throw conflict(error); }
}
export async function updateZone(id: string, input: DeliveryZoneInput) {
  const item = await DeliveryZone.findById(id);
  if (!item) throw new AppError(404, "DELIVERY_ZONE_NOT_FOUND", "Delivery zone was not found.");
  Object.assign(item, input);
  item.set("description", input.description ?? undefined);
  try { await item.save(); return serialize(item.toObject() as ObjectRecord); } catch (error) { throw conflict(error); }
}
export async function deleteZone(id: string) {
  const item = await DeliveryZone.findById(id);
  if (!item) throw new AppError(404, "DELIVERY_ZONE_NOT_FOUND", "Delivery zone was not found.");
  if (await DeliveryLocation.exists({ zone: id }) || await DeliveryRule.exists({ zone: id })) throw new AppError(409, "DELIVERY_ZONE_IN_USE", "Disable this zone instead; locations or rules still reference it.");
  await item.deleteOne(); return { id };
}

export async function createLocation(input: DeliveryLocationInput) {
  await requireZone(input.zone);
  try { const item = new DeliveryLocation(input as Record<string, unknown>); await item.save(); return serialize(item.toObject() as ObjectRecord); } catch (error) { throw conflict(error); }
}
export async function updateLocation(id: string, input: DeliveryLocationInput) {
  await requireZone(input.zone);
  const item = await DeliveryLocation.findById(id);
  if (!item) throw new AppError(404, "DELIVERY_LOCATION_NOT_FOUND", "Delivery location was not found.");
  Object.assign(item, input);
  item.set("area", input.area ?? undefined);
  item.set("zone", input.zone ?? undefined);
  try { await item.save(); return serialize(item.toObject() as ObjectRecord); } catch (error) { throw conflict(error); }
}
export async function deleteLocation(id: string) {
  const item = await DeliveryLocation.findById(id);
  if (!item) throw new AppError(404, "DELIVERY_LOCATION_NOT_FOUND", "Delivery location was not found.");
  await item.deleteOne(); return { id };
}

export async function createRule(input: DeliveryRuleInput) {
  await requireZone(input.zone);
  try { const item = new DeliveryRule(input as Record<string, unknown>); await item.save(); return serialize(item.toObject() as ObjectRecord); } catch (error) { throw conflict(error); }
}
export async function updateRule(id: string, input: DeliveryRuleInput) {
  await requireZone(input.zone);
  const item = await DeliveryRule.findById(id).select("+matchKey");
  if (!item) throw new AppError(404, "DELIVERY_RULE_NOT_FOUND", "Delivery rule was not found.");
  Object.assign(item, input);
  item.set("zone", input.scope === "zone" ? input.zone : undefined);
  item.set("division", ["division", "district", "area"].includes(input.scope) ? input.division : undefined);
  item.set("district", ["district", "area"].includes(input.scope) ? input.district : undefined);
  item.set("area", input.scope === "area" ? input.area : undefined);
  item.set("freeAbove", input.freeAbove ?? undefined);
  try { await item.save(); return serialize(item.toObject() as ObjectRecord); } catch (error) { throw conflict(error); }
}
export async function deleteRule(id: string) {
  const item = await DeliveryRule.findById(id);
  if (!item) throw new AppError(404, "DELIVERY_RULE_NOT_FOUND", "Delivery rule was not found.");
  await item.deleteOne(); return { id };
}
