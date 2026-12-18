import { randomUUID } from "node:crypto";

import mongoose, { Types } from "mongoose";
import { DEFAULT_STORE_NAME } from "@tech-commerce/shared";

import { processUploadedImage } from "../media/image-pipeline.js";
import { mediaStorage } from "../media/storage-adapters.js";
import { Coupon, InventoryMovement, Order, Payment, Product, ProductVariant, Shipment } from "../models/index.js";
import * as repository from "../repositories/admin-platform.repository.js";
import { AppError } from "../utils/app-error.js";
import { paginationMeta } from "../utils/pagination.js";
import type { AdminListQuery, AnalyticsQuery, CmsInput, CouponInput, MediaAssignmentInput, MediaInput, MediaListQuery, MediaUploadInput, OrderListQuery, SettingsUpdateInput } from "../validators/admin-platform.validator.js";

type PlainRecord = Record<string, unknown> & { _id?: Types.ObjectId; __v?: number };
// Mongoose lean/populate unions are intentionally normalized at this API boundary.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DynamicRecord = Record<string, any>;
const record = (value: unknown) => {
  const source = value as PlainRecord;
  const next = { ...source, id: String(source._id) };
  delete next._id;
  delete next.__v;
  return next;
};
const paginated = (items: unknown[], total: number, query: AdminListQuery) => ({ items: items.map(record), pagination: paginationMeta(total, query.page, query.limit) });

export const dashboard = repository.dashboardSummary;
export const analytics = (query: AnalyticsQuery) => repository.analytics(query.days);
export const search = (term: string) => repository.globalSearch(term);

export async function notifications(adminId: string) {
  return (await repository.notificationsFor(adminId)).map(record);
}
export async function readNotification(adminId: string, id: string) {
  const notification = await repository.notificationFor(adminId, id);
  if (!notification) throw new AppError(404, "NOTIFICATION_NOT_FOUND", "Notification was not found.");
  notification.status = "read";
  notification.readAt = new Date();
  await notification.save();
  return record(notification.toObject());
}

export async function orders(query: OrderListQuery) {
  const [items, total] = await repository.listOrders(query);
  const shipments = await repository.shipmentsForOrders(items.map((item) => item._id));
  const shipmentRows = shipments as unknown as DynamicRecord[];
  const shipmentMap = new Map(shipmentRows.map((shipment) => [String(shipment.order), shipment]));
  return {
    items: items.map((item) => ({
      ...record(item), itemCount: item.items.reduce((sum, line) => sum + line.quantity, 0),
      shipmentStatus: shipmentMap.get(String(item._id))?.status ?? "unassigned",
    })),
    pagination: paginationMeta(total, query.page, query.limit),
  };
}
const orderTransitions: Record<string, string[]> = {
  pending: ["confirmed"], confirmed: ["processing"], processing: ["ready-to-ship"],
  "ready-to-ship": ["shipment-created", "shipped"], "shipment-created": ["picked-up", "in-transit"],
  "picked-up": ["in-transit", "returned"], "in-transit": ["delivered", "returned"], shipped: ["delivered", "returned"],
  delivered: ["returned", "refunded"], returned: ["refunded"], cancelled: [], refunded: [],
};
export async function updateOrder(orderNumber: string, status: string, adminId: string, note?: string) {
  const order = await repository.orderForAdmin(orderNumber);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  if (order.status !== status && !orderTransitions[order.status]?.includes(status)) throw new AppError(409, "INVALID_ORDER_TRANSITION", `Order cannot move from ${order.status} to ${status}.`);
  if (order.status === status) return orderDetail(orderNumber);
  order.status = status as typeof order.status;
  order.statusHistory.push({ status: order.status, actor: new Types.ObjectId(adminId), actorRole: "admin", ...(note ? { note } : {}) });
  await order.save();
  return orderDetail(orderNumber);
}

const dateValue = (value: unknown) => value instanceof Date ? value.toISOString() : String(value);
export async function orderDetail(orderNumber: string) {
  const order = await repository.orderDetailForAdmin(orderNumber);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  const orderData = order as unknown as DynamicRecord;
  const [payments, shipment, returns, settings] = await Promise.all([
    repository.paymentsForOrder(orderData._id as Types.ObjectId), repository.shipmentForOrder(orderData._id as Types.ObjectId), repository.returnsForOrder(orderData._id as Types.ObjectId), repository.invoiceSettings(),
  ]);
  const paymentRows = payments as unknown as DynamicRecord[];
  const shipmentData = shipment as unknown as DynamicRecord | null;
  const returnRows = returns as unknown as DynamicRecord[];
  const settingsData = settings as unknown as DynamicRecord | null;
  const logo = settingsData?.logo && typeof settingsData.logo === "object" ? settingsData.logo as DynamicRecord : undefined;
  const orderHistory = orderData.statusHistory.length ? orderData.statusHistory as DynamicRecord[] : [{ status: "placed", at: orderData.placedAt, actorRole: "system", note: "Order placed." }];
  const timeline = [
    ...orderHistory.map((entry) => ({ type: "order", status: entry.status, at: dateValue(entry.at), ...(entry.note ? { note: entry.note } : {}) })),
    ...((shipmentData?.history ?? []) as DynamicRecord[]).map((entry) => ({ type: "shipment", status: entry.status, at: dateValue(entry.at), ...(entry.note ? { note: entry.note } : {}) })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return {
    id: String(orderData._id), invoiceNumber: `INV-${orderData.orderNumber}`, orderNumber: orderData.orderNumber, status: orderData.status,
    placedAt: dateValue(orderData.placedAt), updatedAt: dateValue(orderData.updatedAt), currency: orderData.currency,
    customer: {
      id: orderData.customer?._id ? String(orderData.customer._id) : undefined,
      name: orderData.shippingAddressSnapshot.recipientName, phone: orderData.shippingAddressSnapshot.phone,
      email: orderData.guestEmailSnapshot ?? orderData.customer?.email,
      account: orderData.customer?.displayName ? { displayName: String(orderData.customer.displayName), status: String(orderData.customer.status) } : undefined,
    },
    address: orderData.shippingAddressSnapshot,
    delivery: orderData.deliverySnapshot,
    items: (orderData.items as DynamicRecord[]).map((item) => ({
      id: String(item._id), productId: String(item.product), ...(item.variant ? { variantId: String(item.variant) } : {}),
      name: item.productNameSnapshot, sku: item.skuSnapshot, attributes: item.variantAttributesSnapshot,
      quantity: item.quantity, unitPrice: item.unitPriceSnapshot, lineTotal: item.lineTotal,
      ...(item.imageSnapshot ? { image: item.imageSnapshot } : {}), ...(item.warrantySnapshot ? { warranty: item.warrantySnapshot } : {}),
    })),
    totals: { subtotal: orderData.subtotal, discount: orderData.discountTotal, delivery: orderData.shippingTotal, paymentCharge: orderData.paymentCharge, tax: orderData.taxTotal, grandTotal: orderData.grandTotal },
    paymentMethod: orderData.paymentConfigurationSnapshot,
    paymentStatus: orderData.paymentStatus,
    payments: paymentRows.map((payment) => ({ id: String(payment._id), amount: payment.amount, method: payment.method, provider: payment.provider, mode: payment.mode, verification: payment.verification, status: payment.status, providerReference: payment.providerReference, createdAt: dateValue(payment.createdAt), paidAt: payment.paidAt ? dateValue(payment.paidAt) : undefined })),
    shipment: shipmentData ? { id: String(shipmentData._id), courier: shipmentData.providerNameSnapshot, provider: shipmentData.providerCodeSnapshot, mode: shipmentData.mode, demo: shipmentData.mode === "demo", creationState: shipmentData.creationState, status: shipmentData.status, trackingNumber: shipmentData.trackingNumber, consignmentId: shipmentData.consignmentId, lastUpdate: dateValue(shipmentData.lastSyncedAt ?? shipmentData.updatedAt), history: (shipmentData.history as DynamicRecord[]).map((entry) => ({ status: entry.status, at: dateValue(entry.at), note: entry.note })) } : undefined,
    returns: returnRows.map((entry) => ({ id: String(entry._id), returnNumber: entry.returnNumber, status: entry.status, reason: entry.reason, details: entry.details, item: entry.item, history: (entry.history as DynamicRecord[]).map((history) => ({ status: history.status, at: dateValue(history.at), note: history.note })) })),
    timeline,
    cancellation: orderData.cancelledAt ? { at: dateValue(orderData.cancelledAt), reason: orderData.cancellationReason ?? "Cancelled by Admin." } : undefined,
    brand: { name: settingsData?.siteName ?? DEFAULT_STORE_NAME, ...(logo?.publicUrl ? { logo: { url: logo.publicUrl, alt: logo.alt ?? settingsData?.siteName ?? "Brand logo", width: logo.width, height: logo.height } } : {}) },
  };
}

export async function cancelOrder(orderNumber: string, adminId: string, reason: string) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ orderNumber }).session(session);
      if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
      if (order.status === "cancelled") return;
      if (!["pending", "confirmed", "processing", "ready-to-ship"].includes(order.status)) throw new AppError(409, "ORDER_CANNOT_BE_CANCELLED", `A ${order.status} order cannot be cancelled.`);

      const [shipment, payment] = await Promise.all([
        Shipment.findOne({ order: order._id }).session(session),
        Payment.findOne({ order: order._id }).sort({ createdAt: -1 }).session(session),
      ]);
      if (shipment && !["failed", "cancelled"].includes(shipment.status)) throw new AppError(409, "ACTIVE_SHIPMENT_EXISTS", "Cancel the courier shipment before cancelling this order.");
      const onlinePaymentUnresolved = order.paymentMethodSnapshot !== "cash-on-delivery" && !["failed", "cancelled"].includes(payment?.status ?? order.paymentStatus);
      if (order.paymentStatus === "paid" || payment?.status === "paid" || payment?.status === "authorized" || onlinePaymentUnresolved) throw new AppError(409, "PAYMENT_REQUIRES_RESOLUTION", "Resolve or refund the online payment before cancelling this order.");

      for (const item of order.items) {
        const updated = item.variant
          ? await ProductVariant.findByIdAndUpdate(item.variant, { $inc: { stock: item.quantity } }, { returnDocument: "after", session })
          : await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } }, { returnDocument: "after", session });
        if (!updated) throw new AppError(409, "ORDER_STOCK_TARGET_MISSING", `Stock could not be restored for ${item.skuSnapshot}.`);
        await InventoryMovement.create([{
          product: item.product, ...(item.variant ? { variant: item.variant } : {}), balance: "stock", delta: item.quantity,
          quantityAfter: updated.stock, reason: "return", reference: order.orderNumber, idempotencyKey: `order-cancel:${order._id}:${item._id}`,
        }], { session });
      }
      if (order.coupon) await Coupon.updateOne({ _id: order.coupon, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } }, { session });
      await Payment.updateMany({ order: order._id, status: "pending" }, { $set: { status: "cancelled" } }, { session });
      order.status = "cancelled";
      order.paymentStatus = order.paymentStatus === "unpaid" ? "cancelled" : order.paymentStatus;
      order.cancelledAt = new Date(); order.cancelledBy = new Types.ObjectId(adminId); order.cancellationReason = reason;
      order.statusHistory.push({ status: "cancelled", actor: new Types.ObjectId(adminId), actorRole: "admin", note: reason });
      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return orderDetail(orderNumber);
}

export async function customers(query: AdminListQuery) { const [items, total] = await repository.listCustomers(query); return paginated(items, total, query); }
export async function updateCustomer(id: string, input: { displayName?: string; status?: "active" | "disabled"; notes?: string }) {
  const customer = await repository.customerForAdmin(id);
  if (!customer) throw new AppError(404, "CUSTOMER_NOT_FOUND", "Customer was not found.");
  Object.assign(customer, input);
  await customer.save();
  return record(customer.toObject());
}

export async function payments(query: AdminListQuery) { const [items, total] = await repository.listPayments(query); return paginated(items, total, query); }
export async function coupons(query: AdminListQuery) { const [items, total] = await repository.listCoupons(query); return paginated(items, total, query); }
export async function createCoupon(input: CouponInput) { const coupon = new repository.Coupon(input as never); await coupon.save(); return record(coupon.toObject()); }
export async function updateCoupon(id: string, input: Partial<CouponInput>) {
  const coupon = await repository.couponForAdmin(id);
  if (!coupon) throw new AppError(404, "COUPON_NOT_FOUND", "Coupon was not found.");
  Object.assign(coupon, input); await coupon.save(); return record(coupon.toObject());
}
export async function deleteCoupon(id: string) {
  const coupon = await repository.couponForAdmin(id);
  if (!coupon) throw new AppError(404, "COUPON_NOT_FOUND", "Coupon was not found.");
  if (coupon.usageCount > 0) { coupon.active = false; await coupon.save(); return { id, archived: true }; }
  await coupon.deleteOne(); return { id, archived: false };
}

export async function reviews(query: AdminListQuery) { const [items, total] = await repository.listReviews(query); return paginated(items, total, query); }
export async function updateReview(id: string, status: "pending" | "approved" | "rejected") {
  const review = await repository.reviewForAdmin(id);
  if (!review) throw new AppError(404, "REVIEW_NOT_FOUND", "Review was not found.");
  review.status = status; await review.save(); return record(review.toObject());
}
export async function deleteReview(id: string) {
  const review = await repository.reviewForAdmin(id);
  if (!review) throw new AppError(404, "REVIEW_NOT_FOUND", "Review was not found.");
  await review.deleteOne(); return { id };
}

export async function homepage(query: AdminListQuery) { const [items, total] = await repository.listCms(query); return paginated(items, total, query); }
async function validateCmsReferences(input: Partial<CmsInput>) {
  const selection = input.selection;
  const references = await repository.cmsReferencesExist({
    ...(input.media ? { media: input.media } : {}), ...(selection?.category ? { category: selection.category } : {}),
    ...(selection?.brand ? { brand: selection.brand } : {}), ...(selection?.products ? { products: selection.products } : {}),
  });
  if (!references.media) throw new AppError(422, "INVALID_CMS_MEDIA", "Homepage media must exist and be ready.");
  if (!references.category || !references.brand || !references.products) throw new AppError(422, "INVALID_CMS_SELECTION", "A homepage product selection contains an invalid reference.");
}
export async function createHomepageBlock(input: CmsInput) { await validateCmsReferences(input); const block = new repository.CmsBlock(input as never); await block.save(); return record(block.toObject()); }
export async function updateHomepageBlock(id: string, input: Partial<CmsInput>) {
  const block = await repository.cmsForAdmin(id);
  if (!block) throw new AppError(404, "CMS_BLOCK_NOT_FOUND", "Homepage block was not found.");
  await validateCmsReferences(input);
  const { media: mediaValue, ...rest } = input;
  Object.assign(block, rest);
  if (mediaValue !== undefined) block.set("media", mediaValue ?? undefined);
  await block.save();
  return record(block.toObject());
}
export async function deleteHomepageBlock(id: string) {
  const block = await repository.cmsForAdmin(id);
  if (!block) throw new AppError(404, "CMS_BLOCK_NOT_FOUND", "Homepage block was not found.");
  await block.deleteOne(); return { id };
}

export async function media(query: MediaListQuery) { const [items, total] = await repository.listMedia(query); return paginated(items, total, query); }
export async function createMedia(input: MediaInput) { const asset = new repository.MediaAsset(input as never); await asset.save(); return record(asset.toObject()); }
type ImageUploadSource = Pick<Express.Multer.File, "buffer" | "mimetype" | "originalname">;

async function preparedUpload(file: ImageUploadSource, input: MediaUploadInput) {
  if (!file?.buffer?.length) throw new AppError(400, "MEDIA_FILE_REQUIRED", "Choose an image to upload.");
  return processUploadedImage(file.buffer, file.mimetype, input.purpose);
}
export async function uploadMedia(file: Express.Multer.File, input: MediaUploadInput, adminId: string) {
  const processed = await preparedUpload(file, input);
  const adapter = mediaStorage();
  const asset = new repository.MediaAsset({
    kind: "image", purpose: input.purpose, originalName: file.originalname, storageProvider: adapter.provider,
    storageKey: `pending/${randomUUID()}`, mimeType: "image/webp", sizeBytes: 0,
    width: processed.sourceWidth, height: processed.sourceHeight, checksumSha256: processed.checksumSha256,
    alt: input.alt, status: "processing", uploadedBy: adminId, version: 1,
  });
  await asset.save();
  try {
    const stored = await adapter.storeImage({ assetId: String(asset._id), purpose: input.purpose, version: 1, files: processed.files });
    const primary = stored.find((item) => item.key === "large-webp") ?? stored[0];
    if (!primary) throw new Error("No optimized media variant was stored.");
    Object.assign(asset, { storageKey: primary.storageKey, publicUrl: primary.publicUrl, sizeBytes: primary.sizeBytes, width: primary.width, height: primary.height, variants: stored, status: "ready", failureReason: undefined });
    await asset.save();
    return record(asset.toObject());
  } catch (error) {
    asset.status = "failed"; asset.failureReason = "Storage provider rejected the optimized image."; await asset.save();
    throw error;
  }
}
export async function replaceMedia(id: string, file: ImageUploadSource, input: MediaUploadInput) {
  const asset = await repository.mediaForAdmin(id);
  if (!asset) throw new AppError(404, "MEDIA_NOT_FOUND", "Media asset was not found.");
  if (asset.kind !== "image") throw new AppError(409, "MEDIA_REPLACE_UNSUPPORTED", "Only image assets can be replaced through this workflow.");
  const processed = await preparedUpload(file, input);
  const adapter = mediaStorage();
  const nextVersion = asset.version + 1;
  const stored = await adapter.storeImage({ assetId: String(asset._id), purpose: input.purpose, version: nextVersion, files: processed.files });
  const primary = stored.find((item) => item.key === "large-webp") ?? stored[0];
  if (!primary) throw new AppError(502, "MEDIA_STORAGE_FAILED", "The storage provider did not return an optimized image.");
  asset.previousVersions.push({ storageProvider: asset.storageProvider, storageKey: asset.storageKey, publicUrl: asset.publicUrl, variants: asset.variants, replacedAt: new Date() } as never);
  Object.assign(asset, { purpose: input.purpose, originalName: file.originalname, storageProvider: adapter.provider, storageKey: primary.storageKey, publicUrl: primary.publicUrl, mimeType: "image/webp", sizeBytes: primary.sizeBytes, width: primary.width, height: primary.height, checksumSha256: processed.checksumSha256, variants: stored, version: nextVersion, alt: input.alt ?? asset.alt, status: "ready", failureReason: undefined });
  await asset.save();
  return record(asset.toObject());
}
export async function updateMedia(id: string, input: Partial<MediaInput>) {
  const asset = await repository.mediaForAdmin(id);
  if (!asset) throw new AppError(404, "MEDIA_NOT_FOUND", "Media asset was not found.");
  Object.assign(asset, input); await asset.save(); return record(asset.toObject());
}
export async function deleteMedia(id: string) {
  const asset = await repository.mediaForAdmin(id);
  if (!asset) throw new AppError(404, "MEDIA_NOT_FOUND", "Media asset was not found.");
  if (await repository.mediaReferenceCount(id)) throw new AppError(409, "MEDIA_IN_USE", "This media asset is referenced and cannot be deleted. Replace it or remove every assignment first.");
  if (["cloudinary", "s3", "test", "local"].includes(asset.storageProvider)) {
    const keys = [...new Set([asset.storageKey, ...asset.variants.map((variant) => variant.storageKey)])];
    await mediaStorage(asset.storageProvider).deleteObjects(keys);
  }
  await asset.deleteOne(); return { id };
}
export async function assignMedia(id: string, input: MediaAssignmentInput) {
  const asset = await repository.mediaForAdmin(id);
  if (!asset) throw new AppError(404, "MEDIA_NOT_FOUND", "Media asset was not found.");
  if (asset.kind !== "image" || asset.status !== "ready") throw new AppError(409, "MEDIA_NOT_READY", "Only ready image assets can be assigned.");
  const assignment = await repository.assignMedia(id, asset.alt ?? undefined, input);
  if (!assignment) throw new AppError(404, "MEDIA_TARGET_NOT_FOUND", "The assignment target was not found, or already contains this image.");
  return { assetId: id, ...assignment };
}

async function editableSettings() {
  return (await repository.settings()) ?? repository.SiteSettings.create({ key: "main", siteName: DEFAULT_STORE_NAME });
}
export async function getSettings() { return record((await editableSettings()).toObject()); }
export async function updateTheme(input: Record<string, unknown>) {
  const current = await editableSettings();
  current.set("theme", { ...(current.get("theme") as Record<string, unknown> ?? {}), ...input });
  await current.save(); return record(current.toObject());
}
export async function updateSettings(input: SettingsUpdateInput) {
  for (const field of ["logo", "favicon"] as const) {
    const value = input[field];
    if (value && !(await repository.readyImageForAdmin(value))) throw new AppError(422, "INVALID_BRAND_MEDIA", `${field} must reference a ready image asset.`, [{ field, message: "Choose a ready image from the media library." }]);
  }
  const current = await editableSettings();
  const { footer, ...settings } = input;
  Object.assign(current, settings);
  if (settings.logo === null && settings.logoDisplay === undefined) {
    current.set("logoDisplay", "text");
  } else if (settings.logo && settings.logoDisplay === undefined && current.logoDisplay === "text") {
    current.set("logoDisplay", "image-and-text");
  }
  if (footer) {
    const previous = current.toObject().footer;
    const { socialLinks, ...contact } = footer;
    current.set("footer", { ...previous, ...contact, ...(socialLinks ? { socialLinks: { ...previous?.socialLinks, ...socialLinks } } : {}) });
  }
  await current.save();
  return record(current.toObject());
}
