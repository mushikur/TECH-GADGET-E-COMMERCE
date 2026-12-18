import { randomBytes } from "node:crypto";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Types } from "mongoose";

import { CustomerAddress, ReturnRequest, Review, Wishlist } from "../models/index.js";
import {
  accountMedia, activeDeliveryLocation, allReturns, customerAddress, customerAddresses, customerDashboard, customerReview,
  customerOrder, customerOrders, customerReviews, customerReturn, customerReturns, customerSessions,
  eligibleReviewOrders, paymentForOrder, paymentsForOrders, reviewedProductIds, revokeCustomerSession,
  revokeOtherCustomerSessions, returnForAdmin, shipmentForOrder, shipmentsForOrders, wishlistProducts,
} from "../repositories/account.repository.js";
import { AppError } from "../utils/app-error.js";
import { paginationMeta } from "../utils/pagination.js";
import type {
  AccountListQuery, AddressInput, AddressUpdate, AdminReturnUpdate, ReviewInput, ReviewUpdate, ReturnInput,
} from "../validators/account.validator.js";

interface OrderItemRecord {
  _id: Types.ObjectId; product: Types.ObjectId; variant?: Types.ObjectId | null; productNameSnapshot: string;
  skuSnapshot: string; variantAttributesSnapshot: Array<{ name: string; value: string }>;
  imageSnapshot?: { url: string; alt?: string | null } | null; unitPriceSnapshot: number; quantity: number; lineTotal: number;
}

const iso = (value: Date | string) => value instanceof Date ? value.toISOString() : new Date(value).toISOString();
const returnNumber = () => `RTN-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(4).toString("hex").toUpperCase()}`;

function publicAddress(address: Record<string, unknown> & { _id: unknown }) {
  return {
    id: String(address._id),
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    ...(address.location ? { locationId: String(address.location) } : {}),
    ...(address.locationCodeSnapshot ? { locationCode: address.locationCodeSnapshot } : {}),
    ...(address.locationLabelSnapshot ? { locationLabel: address.locationLabelSnapshot } : {}),
    line1: address.line1,
    ...(address.line2 ? { line2: address.line2 } : {}),
    ...(address.area ? { area: address.area } : {}),
    ...(address.district ? { district: address.district } : {}),
    ...(address.division ? { division: address.division } : {}),
    ...(address.postalCode ? { postalCode: address.postalCode } : {}),
    isDefault: address.isDefault,
  };
}

function orderSummary(order: Record<string, any>, payment?: Record<string, any>, shipment?: Record<string, any>) {
  return {
    orderNumber: order.orderNumber, status: order.status, placedAt: iso(order.placedAt), itemCount: order.items.reduce((sum: number, item: OrderItemRecord) => sum + item.quantity, 0),
    productNames: order.items.slice(0, 2).map((item: OrderItemRecord) => item.productNameSnapshot),
    grandTotal: order.grandTotal, currency: order.currency, paymentStatus: payment?.status ?? order.paymentStatus,
    shipmentStatus: shipment?.status ?? "pending", trackingNumber: shipment?.trackingNumber ?? undefined,
  };
}

function publicOrderDetail(order: Record<string, any>, payment?: Record<string, any> | null, shipment?: Record<string, any> | null) {
  const timeline = [
    { type: "order", status: "placed", at: iso(order.placedAt), label: "Order placed" },
    ...(payment ? [{ type: "payment", status: payment.status, at: iso(payment.updatedAt ?? payment.createdAt), label: `Payment ${String(payment.status).replaceAll("-", " ")}` }] : []),
    ...(shipment?.history?.map((entry: Record<string, any>) => ({ type: "shipment", status: entry.status, at: iso(entry.at), label: String(entry.status).replaceAll("-", " "), ...(entry.note ? { note: entry.note } : {}) })) ?? []),
  ].sort((left, right) => left.at.localeCompare(right.at));
  if (!shipment?.history?.length && order.status !== "pending") timeline.push({ type: "order", status: order.status, at: iso(order.updatedAt), label: String(order.status).replaceAll("-", " ") });
  return {
    orderNumber: order.orderNumber, status: order.status, placedAt: iso(order.placedAt), currency: order.currency,
    items: order.items.map((item: OrderItemRecord) => ({
      id: String(item._id), productId: String(item.product), ...(item.variant ? { variantId: String(item.variant) } : {}),
      name: item.productNameSnapshot, sku: item.skuSnapshot, attributes: item.variantAttributesSnapshot,
      quantity: item.quantity, unitPrice: item.unitPriceSnapshot, lineTotal: item.lineTotal,
      ...(item.imageSnapshot ? { image: { url: item.imageSnapshot.url, alt: item.imageSnapshot.alt ?? item.productNameSnapshot } } : {}),
      returnEligible: order.status === "delivered",
    })),
    totals: { subtotal: order.subtotal, discount: order.discountTotal, delivery: order.shippingTotal, paymentCharge: order.paymentCharge, tax: order.taxTotal, grandTotal: order.grandTotal },
    address: {
      name: order.shippingAddressSnapshot.recipientName, phone: order.shippingAddressSnapshot.phone,
      line1: order.shippingAddressSnapshot.line1, ...(order.shippingAddressSnapshot.line2 ? { line2: order.shippingAddressSnapshot.line2 } : {}),
      area: order.shippingAddressSnapshot.area, district: order.shippingAddressSnapshot.district, division: order.shippingAddressSnapshot.division,
      ...(order.shippingAddressSnapshot.postalCode ? { postalCode: order.shippingAddressSnapshot.postalCode } : {}),
    },
    delivery: {
      ruleName: order.deliverySnapshot.ruleName, scope: order.deliverySnapshot.scope, locationLabel: order.deliverySnapshot.locationLabel,
      fee: order.deliverySnapshot.fee, freeDeliveryApplied: order.deliverySnapshot.freeDeliveryApplied,
      etaMinDays: order.deliverySnapshot.etaMinDays, etaMaxDays: order.deliverySnapshot.etaMaxDays,
    },
    payment: {
      method: order.paymentMethodSnapshot, title: order.paymentConfigurationSnapshot.title,
      status: payment?.status ?? order.paymentStatus, mode: payment?.mode ?? order.paymentConfigurationSnapshot.mode,
      verification: payment?.verification ?? "unverified", ...(payment?.provider ? { provider: payment.provider } : {}),
      ...(payment?.providerReference ? { transactionId: payment.providerReference } : {}),
    },
    shipment: shipment ? {
      status: shipment.status, courier: shipment.providerNameSnapshot, provider: shipment.providerCodeSnapshot,
      mode: shipment.mode, demo: shipment.mode === "demo", ...(shipment.trackingNumber ? { trackingNumber: shipment.trackingNumber } : {}),
      ...(shipment.consignmentId ? { consignmentId: shipment.consignmentId } : {}), lastUpdate: iso(shipment.lastSyncedAt ?? shipment.updatedAt),
    } : { status: "pending", demo: false, lastUpdate: iso(order.updatedAt) },
    timeline,
  };
}

function publicReturn(record: Record<string, any>) {
  return {
    id: String(record._id), returnNumber: record.returnNumber, orderNumber: record.orderNumberSnapshot,
    item: record.item, reason: record.reason, details: record.details, status: record.status,
    history: record.history.map((event: Record<string, any>) => ({ status: event.status, at: iso(event.at), ...(event.note ? { note: event.note } : {}), actorRole: event.actorRole })),
    createdAt: iso(record.createdAt), updatedAt: iso(record.updatedAt),
    ...(record.customer && typeof record.customer === "object" && "displayName" in record.customer ? { customer: record.customer } : {}),
  };
}

async function validateImages(imageIds: string[]) {
  if (!imageIds.length) return [];
  const media = await accountMedia(imageIds);
  if (media.length !== new Set(imageIds).size || media.some((asset) => asset.kind !== "image")) {
    throw new AppError(422, "INVALID_REVIEW_MEDIA", "Choose only ready image assets you are allowed to use.");
  }
  return imageIds.map((id) => new Types.ObjectId(id));
}

export async function getAccountDashboard(customerId: string) {
  const [summary, [recentRecords], addresses] = await Promise.all([
    customerDashboard(customerId), customerOrders(customerId, 1, 3), customerAddresses(customerId),
  ]);
  const recent = recentRecords as unknown as Array<Record<string, any>>;
  const orderIds = recent.map((order) => order._id);
  const [payments, shipments] = await Promise.all([paymentsForOrders(orderIds), shipmentsForOrders(orderIds)]);
  const paymentMap = new Map<string, Record<string, any>>();
  for (const payment of payments as unknown as Array<Record<string, any>>) if (!paymentMap.has(String(payment.order))) paymentMap.set(String(payment.order), payment);
  const shipmentMap = new Map((shipments as unknown as Array<Record<string, any>>).map((shipment) => [String(shipment.order), shipment]));
  return {
    summary, recentOrders: recent.map((order) => orderSummary(order, paymentMap.get(String(order._id)), shipmentMap.get(String(order._id)))),
    defaultAddress: addresses.find((address) => address.isDefault) ? publicAddress(addresses.find((address) => address.isDefault) as unknown as Record<string, unknown> & { _id: unknown }) : null,
  };
}

export async function listAccountOrders(customerId: string, query: AccountListQuery) {
  const [orderRecords, total] = await customerOrders(customerId, query.page, query.limit, query.status);
  const orders = orderRecords as unknown as Array<Record<string, any>>;
  const orderIds = orders.map((order) => order._id);
  const [payments, shipments] = await Promise.all([paymentsForOrders(orderIds), shipmentsForOrders(orderIds)]);
  const paymentMap = new Map<string, Record<string, any>>();
  for (const payment of payments as unknown as Array<Record<string, any>>) if (!paymentMap.has(String(payment.order))) paymentMap.set(String(payment.order), payment);
  const shipmentMap = new Map((shipments as unknown as Array<Record<string, any>>).map((shipment) => [String(shipment.order), shipment]));
  return { items: orders.map((order) => orderSummary(order, paymentMap.get(String(order._id)), shipmentMap.get(String(order._id)))), pagination: paginationMeta(total, query.page, query.limit) };
}

export async function getAccountOrder(customerId: string, orderNumberValue: string) {
  const order = await customerOrder(customerId, orderNumberValue);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  const [payment, shipment] = await Promise.all([paymentForOrder(order._id), shipmentForOrder(order._id)]);
  return publicOrderDetail(order as unknown as Record<string, any>, payment as unknown as Record<string, any> | null, shipment as unknown as Record<string, any> | null);
}

export async function listAccountTracking(customerId: string) {
  const [orderRecords] = await customerOrders(customerId, 1, 50);
  const orders = orderRecords as unknown as Array<Record<string, any>>;
  const active = orders.filter((order) => !["delivered", "cancelled", "returned", "refunded"].includes(order.status));
  const shipments = await shipmentsForOrders(active.map((order) => order._id));
  const shipmentMap = new Map((shipments as unknown as Array<Record<string, any>>).map((shipment) => [String(shipment.order), shipment]));
  return active.map((order) => {
    const shipment = shipmentMap.get(String(order._id));
    return {
      orderNumber: order.orderNumber, orderStatus: order.status, placedAt: iso(order.placedAt),
      shipment: shipment ? {
        status: shipment.status, courier: shipment.providerNameSnapshot, demo: shipment.mode === "demo",
        ...(shipment.trackingNumber ? { trackingNumber: shipment.trackingNumber } : {}),
        timeline: shipment.history.map((event: Record<string, any>) => ({ status: event.status, at: iso(event.at), ...(event.note ? { note: event.note } : {}) })),
        lastUpdate: iso(shipment.lastSyncedAt ?? shipment.updatedAt),
      } : { status: "pending", demo: false, timeline: [{ status: "pending", at: iso(order.placedAt), note: "Order received." }], lastUpdate: iso(order.updatedAt) },
    };
  });
}

export async function getWishlist(customerId: string) {
  const wishlist = await Wishlist.findOne({ customer: customerId }).lean();
  if (!wishlist?.products.length) return [];
  const products = await wishlistProducts(wishlist.products);
  const assetIds = products.flatMap((product) => product.images.slice(0, 1).map((image) => image.asset));
  const media = new Map((await accountMedia(assetIds)).map((asset) => [String(asset._id), asset]));
  const productMap = new Map(products.map((product) => [String(product._id), product]));
  return wishlist.products.flatMap((id) => {
    const product = productMap.get(String(id));
    if (!product) return [];
    const asset = product.images[0] ? media.get(String(product.images[0].asset)) : undefined;
    const brand = product.brand && typeof product.brand === "object" && "name" in product.brand ? product.brand.name : "Technology";
    return [{
      id: String(product._id), name: product.name, slug: product.slug, sku: product.sku, brand,
      price: product.salePrice ?? product.basePrice, ...(product.salePrice != null ? { originalPrice: product.basePrice } : {}),
      inStock: product.hasVariants || product.stock > product.reservedStock,
      ...(asset?.publicUrl ? { image: { url: asset.publicUrl, alt: product.images[0]?.alt || asset.alt || product.name } } : {}),
    }];
  });
}

export async function addWishlistProduct(customerId: string, productId: string) {
  const [product] = await wishlistProducts([productId]);
  if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  await Wishlist.findOneAndUpdate({ customer: customerId }, { $setOnInsert: { customer: customerId }, $addToSet: { products: new Types.ObjectId(productId) } }, { upsert: true, returnDocument: "after" });
  return getWishlist(customerId);
}

export async function removeWishlistProduct(customerId: string, productId: string) {
  await Wishlist.updateOne({ customer: customerId }, { $pull: { products: new Types.ObjectId(productId) } });
  return getWishlist(customerId);
}

export async function listAddresses(customerId: string) {
  return (await customerAddresses(customerId)).map((address) => publicAddress(address as unknown as Record<string, unknown> & { _id: unknown }));
}

async function locationSnapshot(locationId: string) {
  const location = await activeDeliveryLocation(locationId);
  if (!location) throw new AppError(422, "DELIVERY_LOCATION_UNAVAILABLE", "Choose an available delivery location.");
  return { location: location._id, locationCodeSnapshot: location.code, locationLabelSnapshot: location.label, area: location.area || location.label, district: location.district, division: location.division };
}

export async function createAddress(customerId: string, input: AddressInput) {
  const existingCount = await CustomerAddress.countDocuments({ customer: customerId });
  const makeDefault = input.isDefault || existingCount === 0;
  if (makeDefault) await CustomerAddress.updateMany({ customer: customerId, isDefault: true }, { $set: { isDefault: false } });
  const address = await CustomerAddress.create({
    customer: customerId,
    label: input.label,
    recipientName: input.recipientName,
    phone: input.phone,
    ...(input.locationId ? await locationSnapshot(input.locationId) : {}),
    line1: input.line1,
    ...(input.line2 ? { line2: input.line2 } : {}),
    ...(input.postalCode ? { postalCode: input.postalCode } : {}),
    isDefault: makeDefault,
  });
  return publicAddress(address.toObject() as unknown as Record<string, unknown> & { _id: unknown });
}

export async function updateAddress(customerId: string, id: string, input: AddressUpdate) {
  const address = await customerAddress(customerId, id);
  if (!address) throw new AppError(404, "ADDRESS_NOT_FOUND", "Saved address was not found.");
  if (input.isDefault) await CustomerAddress.updateMany({ customer: customerId, _id: { $ne: address._id }, isDefault: true }, { $set: { isDefault: false } });
  if (input.locationId) address.set(await locationSnapshot(input.locationId));
  for (const field of ["label", "recipientName", "phone", "line1", "line2", "postalCode", "isDefault"] as const) {
    if (input[field] !== undefined) address.set(field, input[field]);
  }
  await address.save();
  if (!address.isDefault && !(await CustomerAddress.exists({ customer: customerId, isDefault: true }))) {
    address.isDefault = true;
    await address.save();
  }
  return publicAddress(address.toObject() as unknown as Record<string, unknown> & { _id: unknown });
}

export async function deleteAddress(customerId: string, id: string) {
  const address = await customerAddress(customerId, id);
  if (!address) throw new AppError(404, "ADDRESS_NOT_FOUND", "Saved address was not found.");
  const wasDefault = address.isDefault;
  await address.deleteOne();
  if (wasDefault) await CustomerAddress.findOneAndUpdate({ customer: customerId }, { $set: { isDefault: true } }, { sort: { createdAt: -1 } });
}

export async function listEligibleReviews(customerId: string) {
  const orders = await eligibleReviewOrders(customerId);
  const candidates = new Map<string, { productId: string; orderNumber: string; orderItemId: string; productName: string; sku: string; image?: { url: string; alt: string }; purchasedAt: string }>();
  for (const order of orders) for (const item of order.items as unknown as OrderItemRecord[]) if (!candidates.has(String(item.product))) candidates.set(String(item.product), {
    productId: String(item.product), orderNumber: order.orderNumber, orderItemId: String(item._id), productName: item.productNameSnapshot,
    sku: item.skuSnapshot, ...(item.imageSnapshot ? { image: { url: item.imageSnapshot.url, alt: item.imageSnapshot.alt ?? item.productNameSnapshot } } : {}), purchasedAt: iso(order.placedAt),
  });
  const reviewed = new Set((await reviewedProductIds(customerId, [...candidates.keys()])).map(String));
  return [...candidates.values()].filter((candidate) => !reviewed.has(candidate.productId));
}

export async function listReviews(customerId: string, query: AccountListQuery) {
  const [reviews, total] = await customerReviews(customerId, query.page, query.limit);
  return { items: reviews.map((review) => ({
    id: String(review._id), product: review.product, order: review.order, rating: review.rating, title: review.title,
    body: review.body, status: review.status, verifiedPurchase: review.verifiedPurchase, images: review.images, createdAt: iso(review.createdAt), updatedAt: iso(review.updatedAt),
  })), pagination: paginationMeta(total, query.page, query.limit) };
}

export async function createReview(customerId: string, input: ReviewInput) {
  const order = await customerOrder(customerId, input.orderNumber);
  const item = order?.items.find((candidate) => String(candidate.product) === input.productId);
  if (!order || order.status !== "delivered" || !item) throw new AppError(403, "REVIEW_NOT_ELIGIBLE", "Only delivered products purchased on this account can be reviewed.");
  const images = await validateImages(input.imageIds);
  try {
    const review = await Review.create({ product: input.productId, customer: customerId, order: order._id, rating: input.rating, ...(input.title ? { title: input.title } : {}), body: input.body, images, verifiedPurchase: true, status: "pending" });
    return { id: String(review._id), status: review.status, verifiedPurchase: review.verifiedPurchase };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) throw new AppError(409, "REVIEW_EXISTS", "You have already reviewed this product.");
    throw error;
  }
}

export async function updateReview(customerId: string, id: string, input: ReviewUpdate) {
  const review = await customerReview(customerId, id);
  if (!review) throw new AppError(404, "REVIEW_NOT_FOUND", "Review was not found.");
  if (review.status === "approved") throw new AppError(409, "REVIEW_LOCKED", "Approved reviews cannot be edited. Contact support for help.");
  if (input.imageIds) review.images = await validateImages(input.imageIds);
  if (input.rating !== undefined) review.rating = input.rating;
  if (input.title !== undefined) review.title = input.title;
  if (input.body !== undefined) review.body = input.body;
  review.status = "pending";
  await review.save();
  return { id: String(review._id), status: review.status };
}

export async function listReturns(customerId: string, query: AccountListQuery) {
  const [records, total] = await customerReturns(customerId, query.page, query.limit);
  return { items: records.map((record) => publicReturn(record as unknown as Record<string, any>)), pagination: paginationMeta(total, query.page, query.limit) };
}

export async function getReturn(customerId: string, number: string) {
  const record = await customerReturn(customerId, number);
  if (!record) throw new AppError(404, "RETURN_NOT_FOUND", "Return request was not found.");
  return publicReturn(record as unknown as Record<string, any>);
}

export async function createReturn(customerId: string, input: ReturnInput) {
  const order = await customerOrder(customerId, input.orderNumber);
  const item = order?.items.find((candidate) => String(candidate._id) === input.orderItemId) as unknown as OrderItemRecord | undefined;
  if (!order || order.status !== "delivered" || !item) throw new AppError(403, "RETURN_NOT_ELIGIBLE", "Only delivered items purchased on this account can be returned.");
  if (input.quantity > item.quantity) throw new AppError(422, "RETURN_QUANTITY_INVALID", "Return quantity cannot exceed the purchased quantity.");
  const images = await validateImages(input.imageIds);
  const number = returnNumber();
  try {
    const record = await ReturnRequest.create({
      returnNumber: number, customer: customerId, order: order._id, orderNumberSnapshot: order.orderNumber,
      item: { orderItemId: item._id, product: item.product, productName: item.productNameSnapshot, sku: item.skuSnapshot, variantAttributes: item.variantAttributesSnapshot, ...(item.imageSnapshot?.url ? { imageUrl: item.imageSnapshot.url } : {}), quantity: input.quantity, unitPrice: item.unitPriceSnapshot, lineTotal: item.unitPriceSnapshot * input.quantity },
      reason: input.reason, details: input.details, images, status: "requested", history: [{ status: "requested", actor: customerId, actorRole: "customer", note: "Return request submitted." }],
    });
    return publicReturn(record.toObject() as unknown as Record<string, any>);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) throw new AppError(409, "RETURN_EXISTS", "A return request already exists for this order item.");
    throw error;
  }
}

export async function listAdminReturns(query: AccountListQuery) {
  const [records, total] = await allReturns(query.page, query.limit, query.status);
  return { items: records.map((record) => publicReturn(record as unknown as Record<string, any>)), pagination: paginationMeta(total, query.page, query.limit) };
}

const transitions: Record<string, readonly string[]> = {
  requested: ["under-review", "approved", "rejected", "cancelled"], "under-review": ["approved", "rejected", "cancelled"],
  approved: ["received", "cancelled"], received: ["refunded"], rejected: [], refunded: [], cancelled: [],
};

export async function updateReturnByAdmin(adminId: string, number: string, input: AdminReturnUpdate) {
  const record = await returnForAdmin(number);
  if (!record) throw new AppError(404, "RETURN_NOT_FOUND", "Return request was not found.");
  if (record.status === input.status) return publicReturn(record.toObject() as unknown as Record<string, any>);
  if (!transitions[record.status]?.includes(input.status)) throw new AppError(409, "RETURN_STATUS_INVALID", `A ${record.status} return cannot move to ${input.status}.`);
  record.status = input.status;
  record.reviewedBy = new Types.ObjectId(adminId);
  record.reviewedAt = new Date();
  record.history.push({ status: input.status, actor: new Types.ObjectId(adminId), actorRole: "admin", ...(input.note ? { note: input.note } : {}) });
  await record.save();
  return publicReturn(record.toObject() as unknown as Record<string, any>);
}

export async function listSecuritySessions(customerId: string, currentSessionId: string) {
  return (await customerSessions(customerId)).map((session) => ({
    id: String(session._id), current: String(session._id) === currentSessionId, userAgent: session.userAgent ?? "Unknown device",
    lastUsedAt: iso(session.lastUsedAt), createdAt: iso(session.createdAt), expiresAt: iso(session.expiresAt),
  }));
}

export async function revokeSession(customerId: string, currentSessionId: string, sessionId: string) {
  if (sessionId === currentSessionId) throw new AppError(409, "CURRENT_SESSION", "Use sign out to end the current session.");
  const session = await revokeCustomerSession(customerId, sessionId);
  if (!session) throw new AppError(404, "SESSION_NOT_FOUND", "Session was not found.");
}

export async function revokeOtherSessions(customerId: string, currentSessionId: string) {
  const result = await revokeOtherCustomerSessions(customerId, currentSessionId);
  return { revoked: result.modifiedCount };
}
