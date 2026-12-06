import { Types, type ClientSession } from "mongoose";

import { Product, ProductVariant } from "../models/catalog.js";
import { Cart, Order } from "../models/commerce.js";
import { Coupon, MediaAsset, SiteSettings } from "../models/experience.js";
import { DeliveryLocation, DeliveryRule, Payment, Shipment } from "../models/fulfillment.js";

export interface CartOwner { customerId?: string; guestTokenHash?: string }

export const findCustomerCart = (customerId: string) => Cart.findOne({ customer: customerId }).select("+guestTokenHash");
export const findGuestCart = (guestTokenHash: string) => Cart.findOne({ guestTokenHash }).select("+guestTokenHash");
export const createCart = (owner: CartOwner) => Cart.create({ ...(owner.customerId ? { customer: owner.customerId } : { guestTokenHash: owner.guestTokenHash! }), items: [] });
export const findCartProducts = (ids: unknown[], session?: ClientSession) => Product.find({ _id: { $in: ids } }).session(session ?? null).lean();
export const findCartVariants = (ids: unknown[], session?: ClientSession) => ProductVariant.find({ _id: { $in: ids } }).session(session ?? null).lean();
export const findCartMedia = (ids: unknown[]) => MediaAsset.find({ _id: { $in: ids }, status: "ready" }).select("publicUrl alt width height").lean();
export const findCoupon = (id: unknown, session?: ClientSession) => Coupon.findById(id).session(session ?? null);
export const findCouponByCode = (code: string) => Coupon.findOne({ code });
export const findCheckoutSettings = () => SiteSettings.findOne({ key: "main" }).select("checkout").lean();
export const findDeliveryRules = (session?: ClientSession) => DeliveryRule.find({ active: true }).session(session ?? null).lean();
export const findDeliveryLocation = (id: string, session?: ClientSession) => DeliveryLocation.findOne({ _id: id, active: true }).populate({ path: "zone", match: { active: true }, select: "name code" }).session(session ?? null).lean();
export const findDeliveryLocationsByDistrict = (terms: string[], session?: ClientSession) => DeliveryLocation.find({ active: true, searchTerms: { $in: terms } }).sort({ code: 1 }).populate({ path: "zone", match: { active: true }, select: "name code" }).session(session ?? null).lean();
export const findOrderByIdempotencyKey = (key: string) => Order.findOne({ idempotencyKey: key }).select("+confirmationTokenHash +idempotencyKey");
export const findOrderForConfirmation = (orderNumber: string) => Order.findOne({ orderNumber }).select("+confirmationTokenHash").lean();
export async function findPaymentForOrder(orderId: string | Types.ObjectId) {
  return await Payment.findOne({ order: orderId }).sort({ createdAt: -1 }).select("status provider mode verification").lean() as unknown as { status: string; provider?: string | null; mode: string; verification: string } | null;
}
export async function findShipmentForOrder(orderId: string | Types.ObjectId) {
  return await Shipment.findOne({ order: orderId }).select("status trackingNumber consignmentId providerNameSnapshot providerCodeSnapshot mode history lastSyncedAt updatedAt").lean() as unknown as {
    status: string; trackingNumber?: string | null; consignmentId?: string | null; providerNameSnapshot: string; providerCodeSnapshot: string;
    mode: "demo" | "live"; history: Array<{ status: string; at: Date; note?: string | null; providerStatus?: string | null }>;
    lastSyncedAt?: Date | null; updatedAt: Date;
  } | null;
}
